import type {
  CarePlanItem,
  PersonaPreset,
  FrictionChipMeta,
  WeeklyBudgetOption,
  ClinicianActionChipMeta,
} from '../types/kayako';

// fictional care plans only; preserve the exact instructions used in the engine tests.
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

export const PERSONA_PRESETS: PersonaPreset[] = [
  {
    id: 'persona_carlo',
    name: 'Carlo',
    subtitleEn: '29 · BPO night-shift worker',
    subtitleTl: '29 · BPO worker na night shift',
    carePlan: {
      id: 'plan_carlo',
      source: 'persona_carlo',
      patientLabel: 'Carlo',
      diagnosisSummary: 'Post-consult outpatient plan for newly monitored blood sugar & mild reflux.',
      items: carloItems,
      redFlagDetected: false,
      redFlagMatchedTerms: [],
    },
    suggestedDemoChips: ['night_shift', 'no_fixed_meals', 'no_weekday_leave', 'space_out_labs'],
    suggestedShiftHours: { enabled: true, startTime: '22:00', endTime: '06:00' },
    suggestedBudgetRange: '500_to_1500',
  },
  {
    id: 'persona_rosa',
    name: 'Nanay Rosa',
    subtitleEn: '58 · Market vendor and caregiver',
    subtitleTl: '58 · Tindera sa palengke at tagapag-alaga',
    carePlan: {
      id: 'plan_rosa',
      source: 'persona_rosa',
      patientLabel: 'Nanay Rosa',
      diagnosisSummary: 'Post-consult diabetes and infection follow-up plan.',
      items: rosaItems,
      redFlagDetected: false,
      redFlagMatchedTerms: [],
    },
    suggestedDemoChips: ['no_fridge', 'prefer_generic', 'buy_weekly_tingi', 'space_out_labs', 'need_public_philhealth_lab'],
  },
];

// chip IDs are the same IDs used by the feasibility engine.
export const FRICTION_CHIPS: FrictionChipMeta[] = [
  {
    id: 'night_shift',
    category: 'work_schedule',
    labelEn: 'Night shift',
    labelTl: 'Night shift po ako',
  },
  {
    id: 'no_fixed_meals',
    category: 'work_schedule',
    labelEn: 'No fixed meal breaks',
    labelTl: 'Wala po akong regular na oras ng kain',
  },
  {
    id: 'no_weekday_leave',
    category: 'work_schedule',
    labelEn: "Can't take weekday leave",
    labelTl: 'Mahirap po mag-leave sa weekdays',
  },
  {
    id: 'prefer_generic',
    category: 'budget_levers',
    labelEn: 'Prefer generic / lower-cost meds',
    labelTl: 'Mas ok po kung generic / mas abot-kaya',
    doctorLeverEn: 'Review generic / formulary equivalent if medically appropriate',
    doctorLeverTl: 'Suriin kung may generic o mas abot-kayang katumbas kung angkop',
  },
  {
    id: 'space_out_labs',
    category: 'budget_levers',
    labelEn: 'Need to space out or prioritize labs',
    labelTl: 'Kailangan ko pong i-prioritize o hatiin ang labs',
    doctorLeverEn: 'Prioritize urgent labs and review which can safely wait',
    doctorLeverTl: 'Tukuyin ang urgent na labs at kung alin ang ligtas na ipagpaliban',
  },
  {
    id: 'buy_weekly_tingi',
    category: 'budget_levers',
    labelEn: 'Buying meds weekly / per piece (tingi)',
    labelTl: 'Lingguhan o paunti-unti (tingi) po ang bili ko',
    doctorLeverEn: 'Clarify completion priority and plan refills',
    doctorLeverTl: 'Linawin ang dapat tapusin nang buo at planuhin ang refill',
  },
  {
    id: 'need_public_philhealth_lab',
    category: 'budget_levers',
    labelEn: 'Need public / PhilHealth / lower-cost lab',
    labelTl: 'Naghahanap po ako ng public / PhilHealth lab',
    doctorLeverEn: 'Discuss RHU / PhilHealth / lower-cost lab options',
    doctorLeverTl: 'Pag-usapan ang RHU / PhilHealth / mas abot-kayang lab',
  },
  {
    id: 'limit_repeat_visit_fees',
    category: 'budget_levers',
    labelEn: 'Hard to cover repeat travel/consult fees',
    labelTl: 'Mabigat po ang pamasahe o paulit-ulit na follow-up',
    doctorLeverEn: 'Review consolidated visits or an online check-in',
    doctorLeverTl: 'Suriin kung puwedeng pagsamahin ang visits o mag-online check-in',
  },
  {
    id: 'far_from_clinic_lab',
    category: 'travel_access',
    labelEn: 'Far from clinic or lab',
    labelTl: 'Malayo po ang clinic o lab',
  },
  {
    id: 'hard_weekday_commute',
    category: 'travel_access',
    labelEn: 'Difficult weekday commute',
    labelTl: 'Mahirap po bumiyahe sa weekdays',
  },
  {
    id: 'no_fridge',
    category: 'home_caregiving',
    labelEn: 'No refrigerator at home',
    labelTl: 'Wala po kaming ref sa bahay',
  },
  {
    id: 'caregiving_duties',
    category: 'home_caregiving',
    labelEn: 'Caregiving duties',
    labelTl: 'May inaalagaan po akong kapamilya',
  },
  {
    id: 'hard_to_remember_midshift',
    category: 'home_caregiving',
    labelEn: 'Hard to remember medication midshift',
    labelTl: 'Mahirap po matandaan ang gamot habang nagtatrabaho',
  },
];

export const WEEKLY_BUDGET_OPTIONS: WeeklyBudgetOption[] = [
  { value: 'prefer_not_to_share', labelEn: 'Prefer not to share', labelTl: 'Huwag na lang ibahagi' },
  { value: 'under_500', labelEn: 'Under ₱500 / week', labelTl: 'Wala pang ₱500 / linggo' },
  { value: '500_to_1500', labelEn: '₱500 – ₱1,500 / week', labelTl: '₱500 – ₱1,500 / linggo' },
  { value: '1500_to_3000', labelEn: '₱1,500 – ₱3,000 / week', labelTl: '₱1,500 – ₱3,000 / linggo' },
  { value: 'over_3000', labelEn: 'Over ₱3,000 / week', labelTl: 'Mahigit ₱3,000 / linggo' },
];

// these replies are selected by the clinician, never automatically sent.
export const CLINICIAN_ACTION_CHIPS: ClinicianActionChipMeta[] = [
  {
    id: 'discuss_simplified_dosing',
    labelEn: 'Let’s discuss a simplified / shift-friendly dosing option',
    labelTl: 'Pag-usapan natin ang mas simpleng schedule ng gamot na angkop sa shift mo',
  },
  {
    id: 'prioritize_urgent_lab',
    labelEn: 'Prioritize the most urgent lab first; we can schedule the rest later',
    labelTl: 'Unahin natin ang pinaka-urgent na lab; maaari nating i-schedule ang iba sa susunod',
  },
  {
    id: 'offer_generic_option',
    labelEn: 'I can update the prescription with a generic / lower-cost equivalent',
    labelTl: 'Maaari kong i-update ang reseta gamit ang generic / mas abot-kayang katumbas',
  },
  {
    id: 'suggest_public_philhealth_lab',
    labelEn: 'You may use an RHU, PhilHealth Konsulta, or lower-cost partner lab',
    labelTl: 'Maaari kang gumamit ng RHU, PhilHealth Konsulta, o mas abot-kayang partner lab',
  },
  {
    id: 'clarify_tingi_refill_plan',
    labelEn: 'Let’s align on which full-course meds must not be paused and plan refills',
    labelTl: 'Linawin natin ang mga gamot na dapat tapusin nang buo at planuhin ang refill',
  },
  {
    id: 'review_storage_safe_option',
    labelEn: 'Let’s review room-temperature-safe storage or an alternative formulation',
    labelTl: 'Suriin natin ang ligtas na storage sa room temperature o ibang angkop na formulation',
  },
  {
    id: 'schedule_quick_followup',
    labelEn: 'Let’s do a quick 5-minute E-Konsulta follow-up to finalize your adjusted plan',
    labelTl: 'Mag-5-minutong E-Konsulta follow-up tayo para ma-finalize ang plano mo',
  },
];
