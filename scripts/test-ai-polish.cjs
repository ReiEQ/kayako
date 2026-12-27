const assert = require('node:assert/strict');
const path = require('node:path');
const { createJiti } = require('jiti');

// Import real route handlers and inject a fake transport; never call Gemini.
const jiti = createJiti(__filename, { alias: { '@': path.join(__dirname, '../src') } });
const gemini = jiti('../src/lib/gemini.ts');
const { getPolishBarriers, validateDraftRewrite, reconstructContextualDraft } = jiti('../src/lib/doctorDraftSafety.ts');
const { PERSONA_PRESETS } = jiti('../src/data/personas.ts');
const { createDefaultConstraints } = jiti('../src/lib/storage.ts');
const { evaluateCarePlan, generateOfflineDoctorCard } = jiti('../src/lib/feasibilityEngine.ts');
const { detectRedFlags } = jiti('../src/data/redFlags.ts');
// Simulate the model's bilingual composition plan. No live call in regression tests.
function compose(barriers, variant = 0) {
  return {
    opening: variant, closing: variant + 1,
    barriers: barriers.map((b, i) => ({ id: b.id, style: variant, transition: i ? variant + 1 : 0 })),
    selectedConsiderationIds: [],
  };
}
const request = body => new Request('http://localhost/api/draft-card', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

function makeFixture(preset, note = '') {
  const constraints = {
    ...createDefaultConstraints(), selectedChips: [...preset.suggestedDemoChips],
    shiftHours: preset.suggestedShiftHours || createDefaultConstraints().shiftHours,
    weeklyBudgetRange: preset.suggestedBudgetRange || 'prefer_not_to_share',
    includeShiftHoursInNote: false, includeBudgetRangeInNote: false, optionalNote: note,
  };
  const assessments = evaluateCarePlan(preset.carePlan.items, constraints);
  const conflicts = assessments.filter(c => c.includeInDoctorNote && c.severity !== 'fits');
  // Deliberately pass unapproved material to verify the server filters it, too.
  const privateConflict = { ...conflicts[0], id: 'secret', carePlanItemId: 'secret', matchedRuleIds: ['RULE_06_TINGI_COURSE'],
    itemName: 'PRIVATE_SENTINEL', originalInstruction: 'PRIVATE_INSTRUCTION', includeInDoctorNote: false };
  return {
    constraints, conflicts, body: {
      locale: 'en', patientLabel: 'PATIENT_SENTINEL',
      carePlanItems: [...preset.carePlan.items, { id: 'secret', category: 'medication', name: 'PRIVATE_SENTINEL', originalInstruction: 'PRIVATE_INSTRUCTION' }],
      sharedConflicts: [...conflicts, privateConflict], optionalNote: note,
    },
  };
}

async function main() {
  const barriers = [{ id: 0, topics: ['storage'] }, { id: 1, topics: ['affordability'] }];
  const valid = compose(barriers);
  assert.deepEqual(validateDraftRewrite(valid, 0, barriers), { ok: true, value: valid });
  const alternate = compose(barriers, 1);
  assert.deepEqual(validateDraftRewrite(alternate, 0, barriers), { ok: true, value: alternate });
  const badCases = [
    [null, 'shape'], [{}, 'shape'],
    [{ ...valid, opening: 'Stop medication.' }, 'opening_or_closing'],
    [{ ...valid, closing: 4 }, 'opening_or_closing'],
    [{ ...valid, barriers: [valid.barriers[0]] }, 'barrier_coverage'],
    [{ ...valid, barriers: [valid.barriers[0], valid.barriers[0]] }, 'barrier_coverage'],
    [{ ...valid, barriers: [valid.barriers[0], { ...valid.barriers[1], id: 99 }] }, 'barrier_coverage'],
    [{ ...valid, barriers: [{ ...valid.barriers[0], style: 'skip the lab' }, valid.barriers[1]] }, 'barrier_choice'],
    [{ ...valid, barriers: [{ ...valid.barriers[0], transition: 3 }, valid.barriers[1]] }, 'barrier_choice'],
    [{ ...valid, barriers: [{ ...valid.barriers[0], text: 'Unapproved advice' }, valid.barriers[1]] }, 'barrier_choice'],
    [{ ...valid, selectedConsiderationIds: [0] }, 'consideration_choice'],
    [{ ...valid, injectedText: 'x' }, 'shape'],
  ];
  for (const [bad, reason] of badCases) assert.deepEqual(validateDraftRewrite(bad, 0, barriers), { ok: false, reason });
  for (const ids of [[0,0], [0,1,2], [1.5]]) {
    assert.deepEqual(validateDraftRewrite({ ...valid, selectedConsiderationIds: ids }, 3, barriers), { ok: false, reason: 'consideration_choice' });
  }
  // Order of model objects and JSON whitespace do not determine validity.
  assert.equal(validateDraftRewrite({ ...valid, barriers: [...valid.barriers].reverse() }, 0, barriers).ok, true);
  console.log('PASS: all barrier IDs required once, strict choices, no unsafe text or unknown IDs');
  // Polish configuration is independent of the existing extraction model.
  const previousPolishModel = process.env.GEMINI_POLISH_MODEL;
  const extractionModel = gemini.DEFAULT_GEMINI_MODEL;
  delete process.env.GEMINI_POLISH_MODEL;
  assert.equal(gemini.getGeminiPolishModel(), 'gemini-3.5-flash-lite');
  process.env.GEMINI_POLISH_MODEL = 'synthetic-polish-model';
  assert.equal(gemini.getGeminiPolishModel(), 'synthetic-polish-model');
  assert.equal(gemini.DEFAULT_GEMINI_MODEL, extractionModel);
  assert.equal(gemini.DEFAULT_GEMINI_TIMEOUT_MS, 25000);
  delete process.env.GEMINI_POLISH_MODEL;
  console.log('PASS: independent Polish model and unchanged Vision default/timeout');

  // Jiti uses the same cached module for the route, so this exercises the real
  // route's filtering, reconstruction and failure handling with controlled model results.
  let observed;
  let mode = 'success';
  const originalGenerate = gemini.generateStructuredJson;
  gemini.generateStructuredJson = async options => {
    observed = options;
    if (mode === 'missing_api_key') return { ok: false, reason: 'missing_api_key' };
    if (mode === 'timeout') return { ok: false, reason: 'timeout' };
    if (mode === 'invalid_json') return { ok: false, reason: 'invalid_json' };
    if (mode === 'rate_limited') return { ok: false, reason: 'rate_limited' };
    if (mode === 'throw') throw Error('synthetic failure');
    const context = JSON.parse(options.input);
    const rewrite = compose(context.barriers, mode === 'alternate' ? 1 : 0);
    if (mode === 'invalid') return { ok: true, data: { ...rewrite, barriers: rewrite.barriers.slice(1) } };
    return { ok: true, data: { ...rewrite, selectedConsiderationIds: context.candidates.length ? [0] : [] } };
  };
  const { POST } = jiti('../src/app/api/draft-card/route.ts');
  const carlo = PERSONA_PRESETS.find(p => p.id === 'persona_carlo');
  const rosa = PERSONA_PRESETS.find(p => p.id === 'persona_rosa');
  assert.ok(carlo && rosa);
  for (const preset of [carlo, rosa]) {
    const fixture = makeFixture(preset, 'NOTE_SENTINEL: I cannot understand English.\nPlease review the instructions together.');
    const result = await (await POST(request(fixture.body))).json();
    assert.equal(result.usedFallback, false);
    assert.ok(observed);
    assert.equal(observed.timeoutMs, 15000);
    assert.equal(observed.model, 'gemini-3.5-flash-lite');
    assert.equal(observed.redactErrorDetails, true);
    for (const secret of ['PATIENT_SENTINEL', 'PRIVATE_SENTINEL', 'PRIVATE_INSTRUCTION', 'NOTE_SENTINEL', 'Metformin', 'originalInstruction', 'draftTextEn', '₱', '22:00']) {
      assert.ok(!observed.input.includes(secret), 'unexpected model input: ' + secret);
    }
    assert.ok(observed.input.length < 3500);
    assert.ok(!observed.input.includes('refills') || fixture.conflicts.some(c => c.matchedRuleIds.includes('RULE_06_TINGI_COURSE')));
    assert.equal(result.aiEdgeCases.length, 1);
    assert.ok(result.aiEdgeCases.every(e => e.includeInDoctorNote === false && e.source === 'ai_consideration'));
    assert.ok(fixture.conflicts.some(c => c.carePlanItemId === result.aiEdgeCases[0].carePlanItemId && c.originalInstruction === result.aiEdgeCases[0].originalInstruction));
    for (const [tone, draft] of [['en', result.draftTextEn], ['tl', result.draftTextTl]]) {
      const baseline = generateOfflineDoctorCard({ patientLabel: preset.carePlan.patientLabel, tone, assessments: fixture.conflicts, constraints: fixture.constraints });
      const context = JSON.parse(observed.input);
      const expected = compose(context.barriers);
      assert.equal(draft, reconstructContextualDraft(baseline, tone, fixture.conflicts, context.barriers, expected));
      assert.equal(context.barriers.length, fixture.conflicts.length);
      for (const c of fixture.conflicts) {
        assert.ok(draft.includes(c.itemName));
        const original = tone === 'en' ? c.draftQuestionEn ?? c.reasonEn : c.draftQuestionTl ?? c.reasonTl;
        // Every clinical question clause is verbatim, even when its known nonclinical lead changes.
        for (const part of original.split(/(?<=\?) /)) {
          const clinical = part.includes(' — ') ? part.split(' — ').slice(1).join(' — ') : part;
          assert.ok(draft.includes(clinical), 'missing original question: ' + clinical);
        }
        const item = preset.carePlan.items.find(item => item.id === c.carePlanItemId);
        assert.equal(c.originalInstruction, item.originalInstruction);
      }
      assert.ok(draft.endsWith(baseline.split('\n').at(-1)));
      assert.ok(draft.includes(fixture.constraints.optionalNote));
      assert.ok(!draft.includes('PRIVATE_SENTINEL'));
    }
  }
  console.log('PASS: both personas, exact bilingual content, private candidates, compact Gemini input');

  // Known nonclinical leads are replaced once; complete and unknown questions
  // keep their original wording rather than gaining a redundant explanation.
  const sample = makeFixture(carlo);
  const original = { ...sample.conflicts[0], itemName: 'Plan item',
    draftQuestionEn: 'We do not have a refrigerator at home — how should I store this safely, or is there another suitable option?',
    draftQuestionTl: 'Wala po kaming ref sa bahay — paano ko po ito maitatago nang ligtas, o may iba pa pong angkop na opsyon?' };
  const generic = { ...original,
    draftQuestionEn: 'May I ask if a generic or lower-cost option is appropriate for this medication?',
    draftQuestionTl: 'Pwede po bang itanong kung ok ang generic o mas abot-kayang opsyon para sa gamot na ito?' };
  const one = (rule, name, item = original) => ({
    ...sample.body, sharedConflicts: [{
      ...item, severity: 'cost_access_barrier', matchedRuleIds: [rule],
    }, {
      ...item, id: 'private-' + name, matchedRuleIds: ['RULE_06_TINGI_COURSE'],
      includeInDoctorNote: false,
    }],
  });
  const resultA = await (await POST(request(one('RULE_04_NO_FRIDGE', 'a')))).json();
  const inputA = JSON.parse(observed.input);
  const resultB = await (await POST(request(one('RULE_05_GENERIC_LEVER', 'b', generic)))).json();
  const inputB = JSON.parse(observed.input);
  assert.equal(resultA.usedFallback, false);
  assert.equal(resultB.usedFallback, false);
  assert.equal(inputA.sharedBarrierCount, inputB.sharedBarrierCount);
  assert.equal(inputA.costAccessCount, inputB.costAccessCount);
  assert.ok(resultA.draftTextEn.includes('There is no refrigerator at our home — how should I store this safely, or is there another suitable option?'));
  assert.ok(!resultA.draftTextEn.includes('We do not have a refrigerator at home'));
  assert.ok(resultA.draftTextTl.includes('Wala po kaming refrigerator sa bahay — paano ko po ito maitatago nang ligtas, o may iba pa pong angkop na opsyon?'));
  assert.ok(!resultA.draftTextTl.includes('Wala po kaming ref sa bahay'));
  assert.ok(resultB.draftTextEn.includes('• For Plan item: ' + generic.draftQuestionEn));
  assert.ok(resultB.draftTextTl.includes('• Para po sa Plan item: ' + generic.draftQuestionTl));
  assert.ok(!JSON.stringify(inputA).includes('refills'));
  assert.ok(!JSON.stringify(inputB).includes('refills'));
  mode = 'alternate';
  const alternateResult = await (await POST(request(one('RULE_04_NO_FRIDGE', 'a')))).json();
  assert.equal(alternateResult.usedFallback, false);
  assert.ok(alternateResult.draftTextEn.includes('We have no refrigerator at home — how should I store this safely, or is there another suitable option?'));
  assert.notEqual(alternateResult.draftTextEn, resultA.draftTextEn);
  mode = 'success';
  const unknown = await (await POST(request(one('RULE_99_PRIVATE_SENTINEL', 'a')))).json();
  assert.equal(unknown.usedFallback, false);
  assert.ok(!observed.input.includes('PRIVATE_SENTINEL'));
  assert.ok(unknown.draftTextEn.includes(original.draftQuestionEn));
  const multiBody = one('RULE_04_NO_FRIDGE', 'multi', {
    ...original,
    draftQuestionEn: original.draftQuestionEn + ' ' + generic.draftQuestionEn,
    draftQuestionTl: original.draftQuestionTl + ' ' + generic.draftQuestionTl,
  });
  multiBody.sharedConflicts[0].matchedRuleIds.push('RULE_05_GENERIC_LEVER');
  multiBody.sharedBudgetRangeLabel = 'Under ₱500 / week';
  multiBody.sharedShiftHours = '10:00 PM – 6:00 AM';
  const multiResult = await (await POST(request(multiBody))).json();
  assert.equal(multiResult.usedFallback, false);
  assert.ok(multiResult.draftTextEn.includes('There is no refrigerator at our home — how should I store this safely, or is there another suitable option? ' + generic.draftQuestionEn));
  assert.ok(multiResult.draftTextTl.includes('Wala po kaming refrigerator sa bahay — paano ko po ito maitatago nang ligtas, o may iba pa pong angkop na opsyon? ' + generic.draftQuestionTl));
  assert.ok(!multiResult.draftTextEn.includes('We do not have a refrigerator at home'));
  assert.ok(multiResult.draftTextEn.includes('Under ₱500 / week'));
  assert.ok(multiResult.draftTextEn.includes('10:00 PM – 6:00 AM'));
  assert.ok(!observed.input.includes('₱500') && !observed.input.includes('10:00 PM'));
  assert.deepEqual(getPolishBarriers(multiBody.sharedConflicts), [{ id: 0, topics: ['storage', 'affordability'] }]);
  console.log('PASS: known lead replacement, no duplicate explanations, complete and unfamiliar questions unchanged, multi-rule coverage and private context');
  console.log('Example A:', resultA.draftTextEn.split('\n')[1]);
  console.log('Example B:', resultB.draftTextEn.split('\n')[1]);
  console.log('Alternate A:', alternateResult.draftTextEn.split('\n')[1]);

  const f = makeFixture(carlo, 'Long note: ' + 'Routine detail. '.repeat(100));
  const base = f.conflicts[0];
  const many = Array.from({ length: 24 }, (_, i) => ({
    ...base, id: 'long'+i, carePlanItemId: 'long'+i, itemName: 'Plan item '+i,
    draftQuestionEn: 'Could we review practical timing together? ' + 'I have routine constraints. '.repeat(8),
    draftQuestionTl: 'Pwede po bang pag-usapan ang timing? ' + 'May routine constraints po ako. '.repeat(8),
  }));
  const longBody = {
    ...f.body, sharedConflicts: many,
    carePlanItems: many.map(c => ({ id: c.carePlanItemId, category: 'medication', name: c.itemName, originalInstruction: c.originalInstruction })),
  };
  const long = await (await POST(request(longBody))).json();
  assert.equal(long.usedFallback, false);
  assert.ok(long.draftTextEn.length > 4000 && long.draftTextTl.length > 4000);
  assert.ok(long.draftTextEn.includes(f.constraints.optionalNote.trim()));
  assert.equal(JSON.parse(observed.input).barriers.length, 24);
  for (const c of many) {
    assert.ok(long.draftTextEn.includes(c.itemName + ':'));
    assert.ok(long.draftTextTl.includes(c.itemName + ':'));
  }
  assert.ok(observed.input.length < 3500);
  console.log('PASS: long bilingual drafts >4,000 chars with compact model input');
  console.log('Synthetic long case size:', { providerInputChars: observed.input.length, englishDraftChars: long.draftTextEn.length, taglishDraftChars: long.draftTextTl.length });

  for (const failure of ['timeout', 'invalid_json', 'rate_limited', 'missing_api_key', 'invalid', 'throw']) {
    mode = failure;
    const result = await (await POST(request(f.body))).json();
    assert.equal(result.usedFallback, true);
    assert.equal(result.fallbackReason, failure === 'invalid' ? 'invalid_selection' : failure === 'throw' ? 'api_error' : failure);
    assert.deepEqual(result.aiEdgeCases, []);
    assert.ok(result.draftTextEn.includes(f.constraints.optionalNote.trim()));
    for (const tone of ['en', 'tl']) {
      assert.equal(tone === 'en' ? result.draftTextEn : result.draftTextTl,
        generateOfflineDoctorCard({ patientLabel: f.body.patientLabel, tone, assessments: f.conflicts, constraints: f.constraints }));
    }
  }
  console.log('PASS: timeout, malformed JSON, quota, bounds, exceptions preserve template fallback');

  observed = undefined;
  const noShared = await (await POST(request({ ...f.body, sharedConflicts: [] }))).json();
  assert.equal(noShared.fallbackReason, 'no_shared_conflicts');
  assert.equal(observed, undefined);
  const flag = 'chest pain';
  assert.equal(detectRedFlags(flag).redFlagDetected, true);
  const emergency = await (await POST(request({ ...f.body, optionalNote: flag }))).json();
  assert.equal(emergency.fallbackReason, 'safety_blocked');
  assert.equal(observed, undefined);

  // Verify the actual model helper without a network request.
  const oldKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const missingKey = await originalGenerate({ input: '{}', schema: {}, systemInstruction: 'test' });
    assert.equal(missingKey.reason, 'missing_api_key');
    assert.equal(missingKey.ok, false);
  } finally {
    if (oldKey !== undefined) process.env.GEMINI_API_KEY = oldKey;
  }
  if (previousPolishModel !== undefined) process.env.GEMINI_POLISH_MODEL = previousPolishModel;
  await assert.rejects(gemini.withTimeout(new Promise(() => {}), 5), /timed out/);
  console.log('PASS: zero-consent and emergency bypass, real missing-key fallback and timeout guard');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
