// Optional live benchmark against a running local KayaKo server.
// Uses only the built-in demo cases and never reads or prints an API key.
const path = require('node:path');
const { createJiti } = require('jiti');
const jiti = createJiti(__filename, { alias: { '@': path.join(__dirname, '../src') } });
const { PERSONA_PRESETS } = jiti('../src/data/personas.ts');
const { createDefaultConstraints } = jiti('../src/lib/storage.ts');
const { evaluateCarePlan } = jiti('../src/lib/feasibilityEngine.ts');

async function main() {
  let success = 0;
  let total = 0;
  const durations = [];
  for (const preset of PERSONA_PRESETS) {
    const constraints = {
      ...createDefaultConstraints(),
      selectedChips: [...preset.suggestedDemoChips],
      shiftHours: preset.suggestedShiftHours || createDefaultConstraints().shiftHours,
      weeklyBudgetRange: preset.suggestedBudgetRange || 'prefer_not_to_share',
      includeShiftHoursInNote: false,
      includeBudgetRangeInNote: false,
    };
    const sharedConflicts = evaluateCarePlan(preset.carePlan.items, constraints)
      .filter(c => c.includeInDoctorNote && c.severity !== 'fits');
    const allowed = new Set(sharedConflicts.map(c => c.carePlanItemId));
    for (const locale of ['en', 'tl', 'en']) {
      total++;
      const started = Date.now();
      try {
        const response = await fetch('http://localhost:3000/api/draft-card', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            locale, patientLabel: preset.carePlan.patientLabel,
            carePlanItems: preset.carePlan.items.filter(item => allowed.has(item.id)),
            sharedConflicts,
            optionalNote: 'Routine detail. '.repeat(70).trim(),
          }),
        });
        const result = await response.json();
        const ms = Date.now() - started;
        if (response.ok && result.usedFallback === false) {
          success++;
          durations.push(ms);
          const draft = (locale === 'en' ? result.draftTextEn : result.draftTextTl);
          console.log(preset.id, locale, ms + 'ms', 'success');
          // Show the refined introduction and every per-barrier line for demo data.
          const lines = draft.split('\n');
          console.log(lines[0]);
          for (const line of lines.filter(line => line.startsWith('• '))) console.log(line);
        } else {
          console.log(preset.id, locale, ms + 'ms', result.fallbackReason || 'HTTP ' + response.status);
        }
      } catch {
        console.log(preset.id, locale, (Date.now() - started) + 'ms', 'Local request failed or timed out');
      }
    }
  }
  console.log('Success:', success + '/' + total,
    'Average successful latency:', durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) + 'ms' : 'n/a');
  if (success !== total) process.exitCode = 1;
}
main().catch(() => { console.error('Local benchmark could not complete.'); process.exitCode = 1; });
