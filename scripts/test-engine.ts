import assert from 'node:assert/strict';
import {
  CLINICIAN_ACTION_CHIPS,
  FRICTION_CHIPS,
  PERSONA_PRESETS,
  WEEKLY_BUDGET_OPTIONS,
} from '../src/data/personas';
import { detectRedFlags } from '../src/data/redFlags';
import { getDictionary } from '../src/i18n/index';
import {
  buildDoctorBrief,
  evaluateCarePlan,
  formatShiftHoursLabel,
  generateOfflineDoctorCard,
  isOvernightShift,
  WEEKLY_BUDGET_LABELS,
} from '../src/lib/feasibilityEngine';
import type { CarePlanItem, PatientConstraints } from '../src/types/kayako';

function makeConstraints(overrides: Partial<PatientConstraints> = {}): PatientConstraints {
  return {
    selectedChips: [],
    shiftHours: {
      enabled: false,
      startTime: '22:00',
      endTime: '06:00',
    },
    weeklyBudgetRange: 'prefer_not_to_share',
    includeShiftHoursInNote: true,
    includeBudgetRangeInNote: false,
    optionalNote: '',
    ...overrides,
  };
}

const carloPreset = PERSONA_PRESETS.find((p) => p.id === 'persona_carlo');
const rosaPreset = PERSONA_PRESETS.find((p) => p.id === 'persona_rosa');

assert.ok(carloPreset, 'persona_carlo must exist in PERSONA_PRESETS');
assert.ok(rosaPreset, 'persona_rosa must exist in PERSONA_PRESETS');

const carloItems = carloPreset.carePlan.items;
const rosaItems = rosaPreset.carePlan.items;

function runSuite(name: string, fn: () => void): void {
  fn();
  console.log(`PASS: ${name}`);
}

runSuite('1. Real Carlo Persona (EN & Taglish cards)', () => {
  const constraints = makeConstraints({
    selectedChips: carloPreset.suggestedDemoChips,
    shiftHours: carloPreset.suggestedShiftHours ?? {
      enabled: true,
      startTime: '22:00',
      endTime: '06:00',
    },
    weeklyBudgetRange: carloPreset.suggestedBudgetRange ?? '500_to_1500',
    includeShiftHoursInNote: true,
    includeBudgetRangeInNote: false,
  });

  const assessments = evaluateCarePlan(carloItems, constraints);
  const byId = new Map(assessments.map((a) => [a.carePlanItemId, a]));

  assert.equal(byId.get('carlo_1')?.severity, 'fits');
  assert.equal(byId.get('carlo_1')?.includeInDoctorNote, false);

  assert.equal(byId.get('carlo_2')?.severity, 'schedule_clash');
  assert.ok(byId.get('carlo_2')?.matchedRuleIds.includes('RULE_01_SHIFT_MEALS'));

  assert.equal(byId.get('carlo_3')?.severity, 'cost_access_barrier');
  assert.ok(byId.get('carlo_3')?.matchedRuleIds.includes('RULE_03_WEEKDAY_LAB'));
  assert.ok(byId.get('carlo_3')?.matchedRuleIds.includes('RULE_07_SPACE_LABS'));

  assert.equal(byId.get('carlo_4')?.severity, 'cost_access_barrier');
  assert.ok(byId.get('carlo_4')?.matchedRuleIds.includes('RULE_09_FOLLOWUP_TRAVEL'));

  const cardTl = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'tl',
    assessments,
    constraints,
  });
  const cardEn = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'en',
    assessments,
    constraints,
  });

  assert.ok(cardTl.includes('Metformin 500mg'));
  assert.ok(cardTl.includes('10:00 PM – 6:00 AM'));
  assert.ok(!cardTl.includes('₱500 – ₱1,500'));
  assert.ok(cardEn.includes('Fasting Blood Sugar'));
  assert.ok(cardEn.includes('10:00 PM – 6:00 AM'));
  assert.ok(!cardEn.includes('₱500 – ₱1,500'));
});

runSuite('2. Real Nanay Rosa Persona', () => {
  const constraints = makeConstraints({
    selectedChips: rosaPreset.suggestedDemoChips,
  });

  const assessments = evaluateCarePlan(rosaItems, constraints);
  const byId = new Map(assessments.map((a) => [a.carePlanItemId, a]));

  assert.deepEqual(
    byId.get('rosa_1')?.matchedRuleIds.sort(),
    ['RULE_04_NO_FRIDGE', 'RULE_05_GENERIC_LEVER', 'RULE_06_TINGI_COURSE'].sort()
  );
  assert.deepEqual(
    byId.get('rosa_2')?.matchedRuleIds.sort(),
    ['RULE_05_GENERIC_LEVER', 'RULE_06_TINGI_COURSE'].sort()
  );
  assert.deepEqual(
    byId.get('rosa_3')?.matchedRuleIds.sort(),
    ['RULE_07_SPACE_LABS', 'RULE_08_PUBLIC_LAB'].sort()
  );
  assert.equal(byId.get('rosa_4')?.severity, 'fits');
});

runSuite('3. Remaining rules (RULE_02, RULE_10, overnight shift-only, multi-lab budget)', () => {
  assert.equal(
    formatShiftHoursLabel({ enabled: true, startTime: '22:00', endTime: '06:00' }),
    '10:00 PM – 6:00 AM'
  );
  assert.equal(isOvernightShift({ enabled: true, startTime: '22:00', endTime: '06:00' }), true);
  assert.equal(isOvernightShift({ enabled: true, startTime: '09:00', endTime: '17:00' }), false);
  assert.equal(isOvernightShift({ enabled: false, startTime: '22:00', endTime: '06:00' }), false);

  const items: CarePlanItem[] = [
    {
      id: 'x_med_midshift',
      category: 'medication',
      name: 'Sample Twice-Daily Med',
      originalInstruction: 'Take 1 tablet twice daily.',
      frequencyPerDay: 2,
    },
    {
      id: 'x_med_meals',
      category: 'medication',
      name: 'Sample Meal Med',
      originalInstruction: 'Take 1 tablet once daily with dinner.',
      frequencyPerDay: 1,
      requiresMeals: true,
    },
    {
      id: 'x_life',
      category: 'lifestyle',
      name: 'Morning Walk',
      originalInstruction: 'Take a 20-minute walk every morning and sleep early.',
    },
    {
      id: 'x_lab_1',
      category: 'lab',
      name: 'CBC',
      originalInstruction: 'Complete CBC.',
    },
    {
      id: 'x_lab_2',
      category: 'lab',
      name: 'Urinalysis',
      originalInstruction: 'Complete Urinalysis.',
    },
  ];

  const assessments = evaluateCarePlan(
    items,
    makeConstraints({
      selectedChips: ['hard_to_remember_midshift', 'caregiving_duties'],
      shiftHours: { enabled: true, startTime: '21:00', endTime: '05:00' },
      weeklyBudgetRange: 'under_500',
    })
  );
  const byId = new Map(assessments.map((a) => [a.carePlanItemId, a]));

  assert.ok(byId.get('x_med_midshift')?.matchedRuleIds.includes('RULE_02_MIDSHIFT_FORGET'));
  assert.ok(byId.get('x_med_meals')?.matchedRuleIds.includes('RULE_01_SHIFT_MEALS'));
  assert.ok(byId.get('x_life')?.matchedRuleIds.includes('RULE_10_LIFESTYLE_SHIFT'));
  assert.ok(byId.get('x_lab_1')?.matchedRuleIds.includes('RULE_07_SPACE_LABS'));
  assert.ok(byId.get('x_lab_2')?.matchedRuleIds.includes('RULE_07_SPACE_LABS'));
});

runSuite('4. Empty constraints return all fits and polite no-conflict card', () => {
  const constraints = makeConstraints();
  const assessments = evaluateCarePlan(carloItems, constraints);

  assert.equal(assessments.every((a) => a.severity === 'fits'), true);

  const message = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'en',
    assessments,
    constraints,
  });
  const brief = buildDoctorBrief({
    patientLabel: carloPreset.carePlan.patientLabel,
    cardTone: 'en',
    patientMessageText: message,
    assessments,
    constraints,
    nowIso: '2026-12-24T08:00:00.000Z',
  });

  assert.equal(brief.sharedConflicts.length, 0);
  assert.equal(brief.fitsCount, carloItems.length);
  assert.equal(brief.totalItemsCount, carloItems.length);
  assert.ok(message.toLowerCase().includes('manageable'));
});

runSuite('5. Anti-hiya privacy isolation', () => {
  const constraints = makeConstraints({
    selectedChips: carloPreset.suggestedDemoChips,
    shiftHours: { enabled: true, startTime: '22:00', endTime: '06:00' },
    weeklyBudgetRange: '500_to_1500',
    includeShiftHoursInNote: false,
    includeBudgetRangeInNote: false,
  });

  const assessments = evaluateCarePlan(carloItems, constraints).map((a) =>
    a.carePlanItemId === 'carlo_4' ? { ...a, includeInDoctorNote: false } : a
  );

  const card = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'en',
    assessments,
    constraints,
  });
  const brief = buildDoctorBrief({
    patientLabel: carloPreset.carePlan.patientLabel,
    cardTone: 'en',
    patientMessageText: card,
    assessments,
    constraints,
    nowIso: '2026-12-24T08:00:00.000Z',
  });

  assert.equal(brief.sharedShiftHours, undefined);
  assert.equal(brief.sharedBudgetRangeLabel, undefined);
  assert.equal(brief.sharedConflicts.some((c) => c.carePlanItemId === 'carlo_4'), false);
  assert.ok(!card.includes('2-Week Clinic Follow-Up'));
  assert.ok(!card.includes('10:00 PM – 6:00 AM'));
  assert.ok(!card.includes(WEEKLY_BUDGET_LABELS['500_to_1500'].en));

  // Even when includeBudgetRangeInNote is true, 'prefer_not_to_share' must stay omitted.
  const preferNotConstraints = makeConstraints({
    weeklyBudgetRange: 'prefer_not_to_share',
    includeBudgetRangeInNote: true,
  });
  const preferNotBrief = buildDoctorBrief({
    patientLabel: carloPreset.carePlan.patientLabel,
    cardTone: 'en',
    patientMessageText: 'test',
    assessments,
    constraints: preferNotConstraints,
    nowIso: '2026-12-24T08:00:00.000Z',
  });
  assert.equal(preferNotBrief.sharedBudgetRangeLabel, undefined);
});

runSuite('6. Clinical safety & verbatim instruction preservation', () => {
  const constraints = makeConstraints({
    selectedChips: [
      'night_shift',
      'no_fixed_meals',
      'no_fridge',
      'prefer_generic',
      'space_out_labs',
    ],
  });

  for (const items of [carloItems, rosaItems]) {
    const assessments = evaluateCarePlan(items, constraints);
    for (const item of items) {
      const match = assessments.find((a) => a.carePlanItemId === item.id);
      assert.equal(match?.originalInstruction, item.originalInstruction);
    }
  }

  const carloAssessments = evaluateCarePlan(carloItems, constraints);
  const cardEn = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'en',
    assessments: carloAssessments,
    constraints,
  });
  const cardTl = generateOfflineDoctorCard({
    patientLabel: carloPreset.carePlan.patientLabel,
    tone: 'tl',
    assessments: carloAssessments,
    constraints,
  });

  assert.ok(cardEn.includes('will not change or stop any medication'));
  assert.ok(cardTl.includes('Hindi po ako magbabago o hihinto ng gamot'));
});

runSuite('7. Real red-flag detection (EN, Taglish, and safe routine text)', () => {
  const enAlert = detectRedFlags('Severe chest pain and shortness of breath since morning.');
  assert.equal(enAlert.redFlagDetected, true);
  assert.ok(enAlert.redFlagMatchedTerms.includes('chest pain'));
  assert.ok(enAlert.redFlagMatchedTerms.includes('shortness of breath'));

  const tlAlert = detectRedFlags('Biglang nahimatay at hirap huminga kanina.');
  assert.equal(tlAlert.redFlagDetected, true);
  assert.ok(tlAlert.redFlagMatchedTerms.includes('nahimatay'));
  assert.ok(tlAlert.redFlagMatchedTerms.includes('hirap huminga'));

  const safeText = detectRedFlags('Metformin 500mg 3x/day with meals.');
  assert.equal(safeText.redFlagDetected, false);
  assert.equal(safeText.redFlagMatchedTerms.length, 0);
});

runSuite('8. Real metadata & bilingual dictionary integrity', () => {
  assert.equal(FRICTION_CHIPS.length, 13);
  assert.equal(WEEKLY_BUDGET_OPTIONS.length, 5);
  assert.equal(CLINICIAN_ACTION_CHIPS.length, 7);

  const enDict = getDictionary('en');
  const tlDict = getDictionary('tl');

  assert.ok(enDict.app.brandName.trim().length > 0);
  assert.ok(tlDict.app.brandName.trim().length > 0);
  assert.ok(enDict.app.clinicalSafetyNotice.trim().length > 0);
  assert.ok(tlDict.app.clinicalSafetyNotice.trim().length > 0);
  assert.equal(enDict.app.brandName, tlDict.app.brandName);
});

console.log('\nAll 8 KayaKo Phase 1C verification test suites passed.');
