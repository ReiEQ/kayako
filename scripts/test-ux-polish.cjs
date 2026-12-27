/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS runner uses Jiti like the existing AI tests. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { createJiti } = require('jiti');
const jiti = createJiti(__filename, { alias: { '@': path.join(__dirname, '../src') }, jsx: { runtime: 'automatic' } });
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const Step3Results = jiti('../src/components/Step3Results.tsx').default;
const Step2DailyLife = jiti('../src/components/Step2DailyLife.tsx').default;
const DoctorView = jiti('../src/components/DoctorView.tsx').default;
const { getDictionary } = jiti('../src/i18n');
const noop = () => {};
const { doctorDraftInputKey, doctorDraftKey, resolveDoctorDraft } = jiti('../src/lib/doctorDraftState.ts');
const { createDefaultSessionState, loadSessionState, saveSessionState, clearSessionState } = jiti('../src/lib/storage.ts');
const { evaluateCarePlan, generateOfflineDoctorCard, buildDoctorBrief } = jiti('../src/lib/feasibilityEngine.ts');
const { PERSONA_PRESETS } = jiti('../src/data/personas.ts');

const storage = new Map();
global.window = { localStorage: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
} };

try {
  for (const preset of PERSONA_PRESETS) {
    const session = createDefaultSessionState();
    session.carePlan = preset.carePlan;
    session.constraints.selectedChips = [...preset.suggestedDemoChips];
    session.assessments = evaluateCarePlan(session.carePlan.items, session.constraints);
    session.currentStep = 3;
    const inputKey = doctorDraftInputKey(session.carePlan, session.assessments, session.constraints);
    const offline = tone => generateOfflineDoctorCard({
      patientLabel: session.carePlan.patientLabel, tone, assessments: session.assessments, constraints: session.constraints,
    });
    const refined = {
      key: inputKey,
      en: offline('en').replace(/^.*\n/, 'Hi Doc! Thank you for my care plan.\n'),
      tl: offline('tl').replace(/^.*\n/, 'Hi Doc! Salamat po sa care plan.\n'),
    };
    session.doctorDraftState = { edited: null, polished: refined };
    const edited = refined.tl + '\nA synthetic patient note.';
    session.doctorDraftState.edited = { key: doctorDraftKey(inputKey, 'tl'), text: edited };
    session.editedDoctorCardText = edited;
    // Simulate the parent preserving state across view changes and a local-storage round trip.
    saveSessionState({ ...session, activeView: 'doctor' });
    const saved = loadSessionState();
    const loadedKey = doctorDraftInputKey(saved.carePlan, saved.assessments, saved.constraints);
    const restored = resolveDoctorDraft(saved.doctorDraftState, loadedKey, 'tl', offline('tl'));
    assert.equal(restored.message, edited);
    assert.equal(restored.generatedDraft, refined.tl);
    assert.equal(restored.isRefined, true);
    assert.equal(restored.isManuallyEdited, true);
    // Render the actual remounted patient screen using the restored session.
    const patientHtml = renderToStaticMarkup(React.createElement(Step3Results, {
      locale: 'en', dictionary: getDictionary('en'), carePlan: saved.carePlan,
      constraints: saved.constraints, assessments: saved.assessments, cardTone: 'tl',
      draftState: saved.doctorDraftState, onDoctorDraftChange: noop,
      onCardToneChange: noop, onSendToDoctor: noop, onBack: noop, onReset: noop,
    }));
    assert.ok(patientHtml.includes('A synthetic patient note.'));
    assert.ok(patientHtml.includes('Restore AI-refined draft'));
    assert.match(patientHtml, /<button[^>]*disabled=""[^>]*>[^<]*(?:<span[^>]*>✓<\/span>)?Refined with AI<\/button>/);
    assert.equal(resolveDoctorDraft(saved.doctorDraftState, loadedKey, 'en', offline('en')).message, refined.en);
    assert.equal(resolveDoctorDraft({ ...saved.doctorDraftState, edited: null }, inputKey, 'tl', offline('tl')).message, refined.tl);

    const changed = session.assessments.map((c, i) => i === 0 ? { ...c, includeInDoctorNote: !c.includeInDoctorNote } : c);
    const staleKeys = [
      doctorDraftInputKey(session.carePlan, changed, session.constraints),
      doctorDraftInputKey(session.carePlan, session.assessments, { ...session.constraints, includeBudgetRangeInNote: true }),
      doctorDraftInputKey(session.carePlan, session.assessments, { ...session.constraints, optionalNote: 'Changed note' }),
      doctorDraftInputKey({ ...session.carePlan, items: session.carePlan.items.slice(1) }, session.assessments, session.constraints),
      doctorDraftInputKey({ ...session.carePlan, redFlagDetected: true }, session.assessments, session.constraints),
    ];
    for (const staleKey of staleKeys) {
      const stale = resolveDoctorDraft(saved.doctorDraftState, staleKey, 'tl', 'Fresh offline draft');
      assert.equal(stale.message, 'Fresh offline draft');
      assert.equal(stale.isRefined, false);
      assert.equal(stale.isManuallyEdited, false);
    }
    // The historical, explicitly sent brief is not replaced by an unsent edit.
    const brief = buildDoctorBrief({
      patientLabel: session.carePlan.patientLabel, cardTone: 'tl',
      patientMessageText: refined.tl, assessments: session.assessments, constraints: session.constraints,
    });
    assert.equal(brief.patientMessageText, refined.tl);
    assert.ok(!JSON.stringify(brief).includes('A synthetic patient note.'));
    assert.ok(brief.sharedConflicts.every(c => c.includeInDoctorNote));
    const doctor = flag => renderToStaticMarkup(React.createElement(DoctorView, {
      locale: 'en', dictionary: getDictionary('en'),
      sentBrief: { ...brief, hasAdditionalPatientMessage: flag }, onSendReply: noop, onBackToPatient: noop,
    }));
    assert.match(doctor(false), /<details(?![^>]* open=)[^>]*>/);
    assert.match(doctor(true), /<details[^>]* open=""[^>]*>/);
    assert.match(doctor(undefined), /<details[^>]* open=""[^>]*>/);
    assert.ok(doctor(true).includes('Includes a patient note or manual edits.'));
    assert.ok(!doctor(false).includes('A synthetic patient note.'));
    if (preset.id === 'persona_rosa') {
      const daily = renderToStaticMarkup(React.createElement(Step2DailyLife, {
        locale: 'tl', dictionary: getDictionary('tl'), constraints: session.constraints,
        onChangeConstraints: noop, onBack: noop, onCheckFeasibility: noop,
      }));
      assert.ok(daily.includes('Wala po kaming ref sa bahay'));
      assert.ok(daily.includes('Mga Opsyon sa Budget'));
    }
  }
  assert.equal(resolveDoctorDraft(null, 'key', 'tl', 'Offline').message, 'Offline');
  assert.equal(resolveDoctorDraft({ polished: { key: 'key', en: null, tl: '' }, edited: null }, 'key', 'tl', 'Offline').isRefined, false);
  const reset = clearSessionState();
  assert.equal(reset.doctorDraftState, null);
  assert.equal(loadSessionState().doctorDraftState, null);
  console.log('PASS: both personas, keyed bilingual draft persistence, manual edit/restore, stale consent and plan rejection, unchanged explicit brief, remounted patient/doctor/accordion render, and reset');
} finally {
  delete global.window;
}
