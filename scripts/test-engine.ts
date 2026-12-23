import assert from 'node:assert/strict';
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

const carloItems: CarePlanItem[] = [
  {
    id: 'carlo_1',
    category: 'medication',
    name: 'Losartan 50mg',
    originalInstruction: 'Take Losartan 50mg once daily at a consistent time you are awake.',
    frequencyPerDay: 1,
    courseType: 'maintenance',
  },
  {
    id: 'carlo_2',
    category: 'medication',
    name: 'Metformin 500mg',
    originalInstruction: 'Take Metformin 500mg 3 times a day with meals (breakfast, lunch, dinner).',
    frequencyPerDay: 3,
    requiresMeals: true,
    courseType: 'maintenance',
  },
  {
    id: 'carlo_3',
    category: 'lab',
    name: 'Fasting Blood Sugar (FBS) & Lipid Profile',
    originalInstruction:
      'Complete Fasting Blood Sugar (FBS) and Lipid Profile (fast 10 hours) on a weekday morning before your next visit.',
    requiresFasting: true,
    weekdayMorningOnly: true,
    isBrandedOrHighCost: true,
  },
  {
    id: 'carlo_4',
    category: 'followup',
    name: '2-Week Clinic Follow-Up',
    originalInstruction: 'Return for a face-to-face clinic follow-up in 2 weeks with lab results.',
    inPersonVisitRequired: true,
  },
];

const rosaItems: CarePlanItem[] = [
  {
    id: 'rosa_1',
    category: 'medication',
    name: 'Insulin Glargine Pen',
    originalInstruction: 'Store unopened Insulin Glargine pen in refrigerator (2–8°C); inject once nightly.',
    frequencyPerDay: 1,
    requiresRefrigeration: true,
    isBrandedOrHighCost: true,
    courseType: 'maintenance',
  },
  {
    id: 'rosa_2',
    category: 'medication',
    name: 'Co-Amoxiclav 625mg',
    originalInstruction: 'Take Co-Amoxiclav 625mg twice daily for 7 full days without skipping.',
    frequencyPerDay: 2,
    isBrandedOrHighCost: true,
    courseType: 'short_course_antibiotic',
  },
  {
    id: 'rosa_3',
    category: 'lab',
    name: 'HbA1c, Urinalysis & Serum Creatinine',
    originalInstruction: 'Complete HbA1c, Urinalysis, and Serum Creatinine this week.',
    weekdayMorningOnly: true,
    isBrandedOrHighCost: true,
  },
  {
    id: 'rosa_4',
    category: 'lifestyle',
    name: 'Gentle Daily Mobility',
    originalInstruction: 'Do light stretching or 10 minutes of gentle walking at home as tolerated.',
  },
];

function runSuite(name: string, fn: () => void): void {
  fn();
  console.log(`PASS: ${name}`);
}

runSuite('1. Carlo Demo Scenario (EN & Taglish cards)', () => {
  const constraints = makeConstraints({
    selectedChips: ['night_shift', 'no_fixed_meals', 'no_weekday_leave', 'space_out_labs'],
    shiftHours: { enabled: true, startTime: '22:00', endTime: '06:00' },
    weeklyBudgetRange: '500_to_1500',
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
    patientLabel: 'Carlo (Fictional Demo)',
    tone: 'tl',
    assessments,
    constraints,
  });
  const cardEn = generateOfflineDoctorCard({
    patientLabel: 'Carlo (Fictional Demo)',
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

runSuite('2. Nanay Rosa Demo Scenario', () => {
  const constraints = makeConstraints({
    selectedChips: ['no_fridge', 'prefer_generic', 'buy_weekly_tingi', 'space_out_labs', 'need_public_philhealth_lab'],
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
  assert.equal(formatShiftHoursLabel({ enabled: true, startTime: '22:00', endTime: '06:00' }), '10:00 PM – 6:00 AM');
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
    patientLabel: 'Carlo (Fictional Demo)',
    tone: 'en',
    assessments,
    constraints,
  });
  const brief = buildDoctorBrief({
    patientLabel: 'Carlo (Fictional Demo)',
    cardTone: 'en',
    patientMessageText: message,
    assessments,
    constraints,
    nowIso: '2026-12-24T08:00:00.000Z',
  });

  assert.equal(brief.sharedConflicts.length, 0);
  assert.equal(brief.fitsCount, 4);
  assert.equal(brief.totalItemsCount, 4);
  assert.ok(message.toLowerCase().includes('manageable'));
});

runSuite('5. Anti-hiya privacy isolation', () => {
  const constraints = makeConstraints({
    selectedChips: ['night_shift', 'no_fixed_meals', 'no_weekday_leave', 'space_out_labs'],
    shiftHours: { enabled: true, startTime: '22:00', endTime: '06:00' },
    weeklyBudgetRange: '500_to_1500',
    includeShiftHoursInNote: false,
    includeBudgetRangeInNote: false,
  });

  const assessments = evaluateCarePlan(carloItems, constraints).map((a) =>
    a.carePlanItemId === 'carlo_4' ? { ...a, includeInDoctorNote: false } : a
  );

  const card = generateOfflineDoctorCard({
    patientLabel: 'Carlo (Fictional Demo)',
    tone: 'en',
    assessments,
    constraints,
  });
  const brief = buildDoctorBrief({
    patientLabel: 'Carlo (Fictional Demo)',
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
    patientLabel: 'Carlo (Fictional Demo)',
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
    selectedChips: ['night_shift', 'no_fixed_meals', 'prefer_generic', 'space_out_labs'],
  });
  const assessments = evaluateCarePlan(carloItems, constraints);

  for (const item of carloItems) {
    const match = assessments.find((a) => a.carePlanItemId === item.id);
    assert.equal(match?.originalInstruction, item.originalInstruction);
  }

  const cardEn = generateOfflineDoctorCard({
    patientLabel: 'Carlo (Fictional Demo)',
    tone: 'en',
    assessments,
    constraints,
  });
  const cardTl = generateOfflineDoctorCard({
    patientLabel: 'Carlo (Fictional Demo)',
    tone: 'tl',
    assessments,
    constraints,
  });

  assert.ok(cardEn.includes('will not change or stop any medication'));
  assert.ok(cardTl.includes('Hindi po ako magbabago o hihinto ng gamot'));
});

console.log('\nAll 6 KayaKo feasibilityEngine test suites passed.');
