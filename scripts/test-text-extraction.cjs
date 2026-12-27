/* eslint-disable @typescript-eslint/no-require-imports -- This CommonJS regression runner uses Jiti like the existing AI tests. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { createJiti } = require('jiti');

// Synthetic fixtures only; intercept the Gemini call before importing the route.
const jiti = createJiti(__filename, { alias: { '@': path.join(__dirname, '../src') } });
const gemini = jiti('../src/lib/gemini.ts');
const original = gemini.generateStructuredJson;
const previousTextModel = process.env.GEMINI_TEXT_MODEL;
const previousPolishModel = process.env.GEMINI_POLISH_MODEL;
const instruction = 'Return for a face-to-face follow-up in 1 week.';
const item = { id: 'test_1', category: 'followup', name: 'Clinic follow-up', originalInstruction: instruction };
const valid = { ok: true, data: { unreadableWarning: false, items: [item] } };
const calls = [];
let response = valid;
gemini.generateStructuredJson = async options => {
  calls.push(options);
  return response;
};
const { POST } = jiti('../src/app/api/extract/route.ts');
const request = body => new Request('http://localhost/api/extract', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const run = async body => {
  const result = await POST(request(body));
  assert.equal(result.status, 200);
  return result.json();
};
const pasted = { mode: 'text', text: instruction };
const image = { mode: 'image', imageBase64: 'AA==', imageMimeType: 'image/png' };

async function main() {
  delete process.env.GEMINI_TEXT_MODEL;
  delete process.env.GEMINI_POLISH_MODEL;
  const visionModel = gemini.DEFAULT_GEMINI_MODEL;
  assert.equal(visionModel, process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite');

  const result = await run(pasted);
  assert.equal(calls.at(-1).model, 'gemini-3.5-flash-lite');
  assert.equal(result.usedFallback, false);
  assert.equal(result.items[0].originalInstruction, instruction);
  assert.equal(calls.at(-1).schema, gemini.EXTRACT_CARE_PLAN_SCHEMA);
  assert.ok(calls.at(-1).input.includes(instruction));
  assert.equal(calls.at(-1).timeoutMs, undefined);

  process.env.GEMINI_TEXT_MODEL = '  synthetic-text-model  ';
  process.env.GEMINI_POLISH_MODEL = 'synthetic-polish-model';
  await run(pasted);
  assert.equal(calls.at(-1).model, 'synthetic-text-model');
  const vision = await run(image);
  assert.equal(vision.usedFallback, false);
  assert.equal(calls.at(-1).model, undefined);
  assert.equal(calls.at(-1).timeoutMs, undefined);
  assert.equal(calls.at(-1).input[1].type, 'image');
  assert.equal(calls.at(-1).input[1].data, image.imageBase64);
  assert.equal(gemini.DEFAULT_GEMINI_MODEL, visionModel);
  assert.equal(gemini.getGeminiPolishModel(), 'synthetic-polish-model');
  assert.equal(gemini.DEFAULT_GEMINI_TIMEOUT_MS, 25000);

  process.env.GEMINI_TEXT_MODEL = '  ';
  await run(pasted);
  assert.equal(calls.at(-1).model, 'gemini-3.5-flash-lite');
  console.log('PASS: independent text, image and Polish model defaults/overrides');

  for (const failure of ['missing_api_key', 'timeout', 'api_error', 'invalid_json', 'rate_limited']) {
    response = { ok: false, reason: failure };
    const fallback = await run(pasted);
    assert.equal(fallback.usedFallback, true);
    assert.equal(fallback.items[0].originalInstruction, instruction);
  }
  response = { ok: true, data: { unreadableWarning: false, items: [
    { ...item, originalInstruction: 'Invented instruction not in source.' },
  ] } };
  const invalid = await run(pasted);
  assert.equal(invalid.usedFallback, true);
  assert.equal(invalid.items[0].originalInstruction, instruction);
  response = { ok: true, data: { unreadableWarning: false, items: [] } };
  assert.equal((await run(pasted)).usedFallback, true);
  response = { ok: false, reason: 'timeout' };
  const redFlag = await run({ mode: 'text', text: 'Chest pain.\n' + instruction });
  assert.equal(redFlag.redFlagDetected, true);
  const ordinaryImage = await run(image);
  assert.equal(ordinaryImage.usedFallback, true);
  assert.equal(ordinaryImage.unreadableWarning, true);
  assert.deepEqual(ordinaryImage.items, []);
  const sampleImage = await run({ ...image, isSampleErx: true });
  assert.equal(sampleImage.usedFallback, true);
  assert.equal(sampleImage.items.length, 3);
  assert.equal(calls.at(-1).model, undefined);
  console.log('PASS: text failure, verbatim validation, red flags and existing image fallbacks');

  const count = calls.length;
  assert.equal((await POST(request({ mode: 'text', text: '' }))).status, 400);
  assert.equal((await POST(request({ mode: 'text', text: 'x'.repeat(12001) }))).status, 400);
  assert.equal(calls.length, count);
  console.log('PASS: invalid/oversized text rejected before AI call');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  gemini.generateStructuredJson = original;
  if (previousTextModel === undefined) delete process.env.GEMINI_TEXT_MODEL;
  else process.env.GEMINI_TEXT_MODEL = previousTextModel;
  if (previousPolishModel === undefined) delete process.env.GEMINI_POLISH_MODEL;
  else process.env.GEMINI_POLISH_MODEL = previousPolishModel;
});
