import type {
  CarePlanItem,
  ConflictAssessment,
  ConflictSeverity,
  DoctorBrief,
  FrictionChipId,
  Locale,
  PatientConstraints,
  ShiftHours,
  WeeklyBudgetRange,
} from '../types/kayako';

export const WEEKLY_BUDGET_LABELS: Record<WeeklyBudgetRange, { en: string; tl: string }> = {
  prefer_not_to_share: {
    en: 'Prefer not to share',
    tl: 'Mas pinipiling hindi ibahagi',
  },
  under_500: {
    en: 'Under ₱500 / week',
    tl: 'Wala pang ₱500 / linggo',
  },
  '500_to_1500': {
    en: '₱500 – ₱1,500 / week',
    tl: '₱500 – ₱1,500 / linggo',
  },
  '1500_to_3000': {
    en: '₱1,500 – ₱3,000 / week',
    tl: '₱1,500 – ₱3,000 / linggo',
  },
  over_3000: {
    en: 'Over ₱3,000 / week',
    tl: 'Mahigit ₱3,000 / linggo',
  },
};

const LEVER_SEPARATOR = ' • ';
const LIFESTYLE_DAYTIME_PATTERN = /morning|umaga|sleep early|maagang tulog|daytime|araw/i;

function parseTimeToMinutes(time24: string): number | null {
  const parts = time24.trim().split(':');
  if (parts.length !== 2) {
    return null;
  }

  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  return hours * 60 + minutes;
}

function formatTime12Hour(time24: string): string {
  const totalMinutes = parseTimeToMinutes(time24);
  if (totalMinutes === null) {
    return time24;
  }

  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const paddedMinutes = String(minutes).padStart(2, '0');

  return `${hours12}:${paddedMinutes} ${suffix}`;
}

/**
 * Formats 24-hour ShiftHours (e.g., "22:00"–"06:00") into a readable 12-hour label.
 */
export function formatShiftHoursLabel(shiftHours: ShiftHours): string {
  return `${formatTime12Hour(shiftHours.startTime)} – ${formatTime12Hour(shiftHours.endTime)}`;
}

/**
 * Returns true when enabled shift hours overlap the overnight window (20:00–06:00).
 */
export function isOvernightShift(shiftHours: ShiftHours): boolean {
  if (!shiftHours.enabled) {
    return false;
  }

  const start = parseTimeToMinutes(shiftHours.startTime);
  const end = parseTimeToMinutes(shiftHours.endTime);

  if (start === null || end === null) {
    return false;
  }

  const eveningStart = 20 * 60;
  const morningEnd = 6 * 60;

  return (
    start >= eveningStart ||
    start < morningEnd ||
    end <= morningEnd ||
    end > eveningStart ||
    start > end
  );
}

interface RuleMatch {
  ruleId: string;
  severity: Exclude<ConflictSeverity, 'fits'>;
  triggeredChips: FrictionChipId[];
  reasonEn: string;
  reasonTl: string;
  doctorLeverEn: string;
  doctorLeverTl: string;
  draftQuestionEn: string;
  draftQuestionTl: string;
}

function deduplicate<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function evaluateItemRules(
  item: CarePlanItem,
  constraints: PatientConstraints,
  labCount: number
): RuleMatch[] {
  const chipSet = new Set<FrictionChipId>(constraints.selectedChips);
  const has = (chipId: FrictionChipId): boolean => chipSet.has(chipId);
  const matches: RuleMatch[] = [];

  // RULE_01_SHIFT_MEALS
  if (
    item.category === 'medication' &&
    ((item.frequencyPerDay ?? 0) >= 3 || item.requiresMeals === true) &&
    (has('night_shift') || has('no_fixed_meals') || isOvernightShift(constraints.shiftHours))
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('night_shift')) triggered.push('night_shift');
    if (has('no_fixed_meals')) triggered.push('no_fixed_meals');

    matches.push({
      ruleId: 'RULE_01_SHIFT_MEALS',
      severity: 'schedule_clash',
      triggeredChips: triggered,
      reasonEn:
        'Dosing frequency / meal timing clashes with shift hours or irregular meal breaks.',
      reasonTl:
        'Tumatama ang dalas ng pag-inom o timing sa kain sa oras ng shift o hindi regular na meal break.',
      doctorLeverEn:
        'Review simplified dosing schedule (e.g., fewer daily doses if clinically appropriate)',
      doctorLeverTl:
        'Suriin kung may mas simpleng schedule ng pag-inom (hal. mas kaunting dose kada araw kung safe naman)',
      draftQuestionEn:
        'My work hours or meal breaks make this schedule hard to follow — may I ask if a more shift-friendly option is appropriate?',
      draftQuestionTl:
        'Mahirap po itong tugmaan dahil sa oras ng shift o hindi fixed na meal breaks — pwede po bang itanong kung may mas angkop na schedule?',
    });
  }

  // RULE_02_MIDSHIFT_FORGET
  if (
    item.category === 'medication' &&
    (item.frequencyPerDay ?? 0) >= 2 &&
    has('hard_to_remember_midshift')
  ) {
    matches.push({
      ruleId: 'RULE_02_MIDSHIFT_FORGET',
      severity: 'schedule_clash',
      triggeredChips: ['hard_to_remember_midshift'],
      reasonEn: 'Multiple daily doses are easy to miss during busy work or caregiving hours.',
      reasonTl:
        'Madaling malimutan ang maraming beses na pag-inom kapag abala sa trabaho o pag-aalaga.',
      doctorLeverEn: 'Align dose timing to reliable daily anchors or simplify regimen',
      doctorLeverTl:
        'Itugma ang oras ng pag-inom sa madaling tandaan na routine o gawing mas simple kung pwede',
      draftQuestionEn:
        'I sometimes struggle to remember mid-shift doses — can we align this with more reliable daily times?',
      draftQuestionTl:
        'Minsan po nalilimutan ko ang dose sa gitna ng shift — pwede po ba nating itugma ito sa mas madaling tandaan na oras?',
    });
  }

  // RULE_03_WEEKDAY_LAB
  if (
    item.category === 'lab' &&
    (item.requiresFasting === true || item.weekdayMorningOnly === true) &&
    (has('no_weekday_leave') || has('hard_weekday_commute') || has('night_shift'))
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('no_weekday_leave')) triggered.push('no_weekday_leave');
    if (has('hard_weekday_commute')) triggered.push('hard_weekday_commute');
    if (has('night_shift')) triggered.push('night_shift');

    matches.push({
      ruleId: 'RULE_03_WEEKDAY_LAB',
      severity: 'schedule_clash',
      triggeredChips: triggered,
      reasonEn:
        'Fasting / weekday morning lab window conflicts with work shift or inability to take weekday leave.',
      reasonTl:
        'Tumatama ang fasting o weekday morning na lab schedule sa shift o hirap makapag-leave sa weekdays.',
      doctorLeverEn: 'Confirm weekend/afternoon lab options or adjust timing window',
      doctorLeverTl:
        'Kumpirmahin kung pwede ang weekend/afternoon lab o ibang angkop na schedule window',
      draftQuestionEn:
        'Weekday mornings are difficult with my schedule — would a weekend or alternative time window still work?',
      draftQuestionTl:
        'Mahirap po para sa akin ang weekday morning — pwede po ba itong gawin sa weekend o ibang oras?',
    });
  }

  // RULE_04_NO_FRIDGE
  if (item.requiresRefrigeration === true && has('no_fridge')) {
    matches.push({
      ruleId: 'RULE_04_NO_FRIDGE',
      severity: 'cost_access_barrier',
      triggeredChips: ['no_fridge'],
      reasonEn:
        'Requires cold storage (2–8°C), but patient does not have a refrigerator at home.',
      reasonTl:
        'Kailangan ng cold storage (2–8°C), pero walang refrigerator sa bahay ang pasyente.',
      doctorLeverEn: 'Confirm safe room-temp storage limits or alternative formulation',
      doctorLeverTl:
        'Kumpirmahin ang ligtas na room-temp storage limit o ibang angkop na formulation',
      draftQuestionEn:
        'We do not have a refrigerator at home — how should I store this safely, or is there another suitable option?',
      draftQuestionTl:
        'Wala po kaming ref sa bahay — paano ko po ito maitatago nang ligtas, o may iba pa pong angkop na opsyon?',
    });
  }

  // RULE_05_GENERIC_LEVER
  if (
    item.category === 'medication' &&
    (has('prefer_generic') ||
      (item.isBrandedOrHighCost === true && constraints.weeklyBudgetRange === 'under_500'))
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('prefer_generic')) triggered.push('prefer_generic');

    matches.push({
      ruleId: 'RULE_05_GENERIC_LEVER',
      severity: 'cost_access_barrier',
      triggeredChips: triggered,
      reasonEn: 'Medication cost may be difficult; patient prefers generic or lower-cost options.',
      reasonTl:
        'Maaaring mabigat ang presyo ng gamot; mas gusto ng pasyente ang generic o mas abot-kayang opsyon.',
      doctorLeverEn: 'Review generic / formulary equivalent if medically appropriate',
      doctorLeverTl: 'Suriin kung may generic o mas abot-kayang katumbas kung ligtas at angkop',
      draftQuestionEn:
        'May I ask if a generic or lower-cost option is appropriate for this medication?',
      draftQuestionTl:
        'Pwede po bang itanong kung ok ang generic o mas abot-kayang opsyon para sa gamot na ito?',
    });
  }

  // RULE_06_TINGI_COURSE
  if (
    item.category === 'medication' &&
    (item.courseType === 'short_course_antibiotic' || item.courseType === 'maintenance') &&
    has('buy_weekly_tingi')
  ) {
    matches.push({
      ruleId: 'RULE_06_TINGI_COURSE',
      severity: 'cost_access_barrier',
      triggeredChips: ['buy_weekly_tingi'],
      reasonEn:
        'Buying per piece or weekly (tingi) risks interrupting a full-course or daily regimen.',
      reasonTl:
        'Ang paunti-unting pagbili (tingi) ay maaaring makaputol sa full-course o araw-araw na gamutan.',
      doctorLeverEn: 'Clarify completion priority & practical refill / pack sizing',
      doctorLeverTl: 'Linawin kung alin ang dapat tapusin nang buo at planuhin ang refill/pack size',
      draftQuestionEn:
        'I usually buy in smaller batches — which doses must not be paused, and how should I plan refills?',
      draftQuestionTl:
        'Paunti-unti o lingguhan po ang bili ko — alin po ang hindi pwedeng putulin, at paano ko po mapaplano ang refill?',
    });
  }

  // RULE_07_SPACE_LABS
  const tightWeeklyBudget =
    constraints.weeklyBudgetRange === 'under_500' ||
    constraints.weeklyBudgetRange === '500_to_1500';
  if (item.category === 'lab' && (has('space_out_labs') || (labCount >= 2 && tightWeeklyBudget))) {
    const triggered: FrictionChipId[] = [];
    if (has('space_out_labs')) triggered.push('space_out_labs');

    matches.push({
      ruleId: 'RULE_07_SPACE_LABS',
      severity: 'cost_access_barrier',
      triggeredChips: triggered,
      reasonEn:
        'Multiple diagnostic labs may exceed a comfortable weekly budget if completed all at once.',
      reasonTl:
        'Maaaring mabigat sa budget kapag sabay-sabay na ginawa ang maraming diagnostic labs.',
      doctorLeverEn: 'Prioritize which lab test is most urgent first vs. deferrable',
      doctorLeverTl: 'I-prioritize kung alin sa mga lab ang pinaka-urgent unahin at alin ang pwede ipahuli',
      draftQuestionEn:
        'To help me budget these tests, which lab should I prioritize first and which can wait if safe?',
      draftQuestionTl:
        'Para po ma-budget ko ang labs, alin po ang pinaka-urgent unahin at alin ang pwedeng isunod kung safe naman po?',
    });
  }

  // RULE_08_PUBLIC_LAB
  if (
    item.category === 'lab' &&
    (has('need_public_philhealth_lab') || has('far_from_clinic_lab'))
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('need_public_philhealth_lab')) triggered.push('need_public_philhealth_lab');
    if (has('far_from_clinic_lab')) triggered.push('far_from_clinic_lab');

    matches.push({
      ruleId: 'RULE_08_PUBLIC_LAB',
      severity: 'cost_access_barrier',
      triggeredChips: triggered,
      reasonEn: 'Distance or lab cost makes private standalone labs hard to access.',
      reasonTl:
        'Dahil sa layo o gastos, mahirap puntahan ang pribadong lab para sa mga test na ito.',
      doctorLeverEn: 'Point to RHU / barangay / PhilHealth Konsulta / lower-cost lab options',
      doctorLeverTl:
        'Magmungkahi ng RHU, barangay health center, PhilHealth Konsulta, o mas murang partner lab',
      draftQuestionEn:
        'May I do these labs at an RHU, PhilHealth Konsulta facility, or closer lower-cost lab?',
      draftQuestionTl:
        'Pwede po bang gawin ang labs sa RHU, PhilHealth Konsulta, o mas malapit at mas abot-kayang lab?',
    });
  }

  // RULE_09_FOLLOWUP_TRAVEL
  if (
    (item.category === 'followup' || item.inPersonVisitRequired === true) &&
    (has('limit_repeat_visit_fees') ||
      has('far_from_clinic_lab') ||
      has('caregiving_duties') ||
      has('no_weekday_leave'))
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('limit_repeat_visit_fees')) triggered.push('limit_repeat_visit_fees');
    if (has('far_from_clinic_lab')) triggered.push('far_from_clinic_lab');
    if (has('caregiving_duties')) triggered.push('caregiving_duties');
    if (has('no_weekday_leave')) triggered.push('no_weekday_leave');

    matches.push({
      ruleId: 'RULE_09_FOLLOWUP_TRAVEL',
      severity: 'cost_access_barrier',
      triggeredChips: triggered,
      reasonEn: 'In-person follow-up creates transport, fee, leave, or caregiving barriers.',
      reasonTl:
        'May balakid sa pamasahe, bayarin, leave, o pag-aalaga ng pamilya ang face-to-face na follow-up.',
      doctorLeverEn: 'Consolidate visits or switch to a brief online E-Konsulta check-in',
      doctorLeverTl:
        'Pagsamahin ang visits o gawing maikling online E-Konsulta check-in muna kung angkop',
      draftQuestionEn:
        'An in-person trip is difficult right now — could we start with an online E-Konsulta check-in first?',
      draftQuestionTl:
        'Mahirap po makabiyahe para sa face-to-face follow-up — pwede po bang online E-Konsulta check-in muna?',
    });
  }

  // RULE_10_LIFESTYLE_SHIFT
  if (
    item.category === 'lifestyle' &&
    (has('night_shift') || has('caregiving_duties')) &&
    LIFESTYLE_DAYTIME_PATTERN.test(item.originalInstruction)
  ) {
    const triggered: FrictionChipId[] = [];
    if (has('night_shift')) triggered.push('night_shift');
    if (has('caregiving_duties')) triggered.push('caregiving_duties');

    matches.push({
      ruleId: 'RULE_10_LIFESTYLE_SHIFT',
      severity: 'schedule_clash',
      triggeredChips: triggered,
      reasonEn: 'Daytime lifestyle target conflicts with night-shift sleep or caregiving schedule.',
      reasonTl:
        'Tumatama ang daytime lifestyle goal sa oras ng tulog dahil sa night shift o pag-aalaga.',
      doctorLeverEn: "Adapt lifestyle goal to fit patient's actual awake window",
      doctorLeverTl: 'Iangkop ang lifestyle goal sa totoong oras ng gising ng pasyente',
      draftQuestionEn:
        'Can we adjust this routine to match my awake hours or caregiving schedule?',
      draftQuestionTl:
        'Pwede po bang iangkop ang routine na ito sa oras ng gising ko o schedule ng pag-aalaga?',
    });
  }

  return matches;
}

/**
 * Evaluates every care plan item deterministically against PatientConstraints (RULE_01–RULE_10).
 * Preserves originalInstruction verbatim on every ConflictAssessment.
 */
export function evaluateCarePlan(
  items: CarePlanItem[],
  constraints: PatientConstraints
): ConflictAssessment[] {
  const labCount = items.filter((item) => item.category === 'lab').length;

  return items.map((item) => {
    const matches = evaluateItemRules(item, constraints, labCount);

    if (matches.length === 0) {
      return {
        id: `assessment_${item.id}`,
        carePlanItemId: item.id,
        itemName: item.name,
        originalInstruction: item.originalInstruction,
        severity: 'fits',
        source: 'rule_engine',
        matchedRuleIds: [],
        triggeredChips: [],
        reasonEn: 'Fits Routine — Safe to follow as prescribed.',
        reasonTl: 'Akmang-akma sa routine — Sundin ayon sa reseta ng doktor.',
        includeInDoctorNote: false,
      };
    }

    const severity: ConflictSeverity = matches.some(
      (match) => match.severity === 'cost_access_barrier'
    )
      ? 'cost_access_barrier'
      : 'schedule_clash';

    return {
      id: `assessment_${item.id}`,
      carePlanItemId: item.id,
      itemName: item.name,
      originalInstruction: item.originalInstruction,
      severity,
      source: 'rule_engine',
      matchedRuleIds: deduplicate(matches.map((match) => match.ruleId)),
      triggeredChips: deduplicate(matches.flatMap((match) => match.triggeredChips)),
      reasonEn: deduplicate(matches.map((match) => match.reasonEn)).join(' '),
      reasonTl: deduplicate(matches.map((match) => match.reasonTl)).join(' '),
      doctorLeverEn: deduplicate(matches.map((match) => match.doctorLeverEn)).join(
        LEVER_SEPARATOR
      ),
      doctorLeverTl: deduplicate(matches.map((match) => match.doctorLeverTl)).join(
        LEVER_SEPARATOR
      ),
      draftQuestionEn: deduplicate(matches.map((match) => match.draftQuestionEn)).join(' '),
      draftQuestionTl: deduplicate(matches.map((match) => match.draftQuestionTl)).join(' '),
      includeInDoctorNote: true,
    };
  });
}

function getSharedShiftHours(constraints: PatientConstraints): string | undefined {
  if (!constraints.shiftHours.enabled || !constraints.includeShiftHoursInNote) {
    return undefined;
  }

  return formatShiftHoursLabel(constraints.shiftHours);
}

function getSharedBudgetRangeLabel(
  constraints: PatientConstraints,
  locale: Locale
): string | undefined {
  if (
    constraints.weeklyBudgetRange === 'prefer_not_to_share' ||
    !constraints.includeBudgetRangeInNote
  ) {
    return undefined;
  }

  return WEEKLY_BUDGET_LABELS[constraints.weeklyBudgetRange][locale];
}

/**
 * Generates an offline, polite English or Taglish Doctor Discussion Card.
 * Strictly excludes unchecked conflicts and private shift/budget fields.
 */
export function generateOfflineDoctorCard(params: {
  patientLabel: string;
  tone: Locale;
  assessments: ConflictAssessment[];
  constraints: PatientConstraints;
}): string {
  const { tone, assessments, constraints } = params;
  const sharedConflicts = assessments.filter(
    (assessment) => assessment.severity !== 'fits' && assessment.includeInDoctorNote
  );
  const sharedShiftHours = getSharedShiftHours(constraints);
  const sharedBudgetLabel = getSharedBudgetRangeLabel(constraints, tone);
  const trimmedNote = constraints.optionalNote.trim();

  if (sharedConflicts.length === 0) {
    const lines: string[] =
      tone === 'tl'
        ? [
            'Hi Doc! Nabasa at naintindihan ko po ang care plan ko, at mukhang kaya ko po itong sundin sa kasalukuyan kong routine.',
          ]
        : [
            'Hi Doc! I reviewed my care plan, and it looks manageable with my current routine.',
          ];

    if (trimmedNote) {
      lines.push(tone === 'tl' ? `Dagdag na note po: ${trimmedNote}` : `Note: ${trimmedNote}`);
    }

    lines.push(
      tone === 'tl'
        ? 'Hindi po ako magbabago o hihinto ng gamot nang wala pong go-signal ninyo. Salamat po, Doc!'
        : 'I will not change or stop any medications or labs without your approval. Thank you, Doc!'
    );

    return lines.join('\n');
  }

  const lines: string[] =
    tone === 'tl'
      ? [
          'Hi Doc! Nabasa at naintindihan ko po ang care plan ko, pero may ilang praktikal na tanong lang po sana ako para masiguro kong masusunod ko ito nang maayos:',
        ]
      : [
          'Hi Doc! I reviewed my care plan and understand the instructions, and I would like to ask a few practical questions so I can follow it consistently:',
        ];

  for (const conflict of sharedConflicts) {
    const question = tone === 'tl' ? conflict.draftQuestionTl : conflict.draftQuestionEn;
    lines.push(
      tone === 'tl'
        ? `• Para po sa ${conflict.itemName}: ${question ?? conflict.reasonTl}`
        : `• For ${conflict.itemName}: ${question ?? conflict.reasonEn}`
    );
  }

  const contextParts: string[] = [];
  if (sharedShiftHours) {
    contextParts.push(
      tone === 'tl' ? `Oras ng shift: ${sharedShiftHours}` : `Shift hours: ${sharedShiftHours}`
    );
  }
  if (sharedBudgetLabel) {
    contextParts.push(
      tone === 'tl'
        ? `Komportableng weekly budget: ${sharedBudgetLabel}`
        : `Weekly comfort budget: ${sharedBudgetLabel}`
    );
  }

  if (contextParts.length > 0) {
    lines.push(contextParts.join(' | '));
  }

  if (trimmedNote) {
    lines.push(tone === 'tl' ? `Dagdag na note po: ${trimmedNote}` : `Additional note: ${trimmedNote}`);
  }

  lines.push(
    tone === 'tl'
      ? 'Hindi po ako magbabago o hihinto ng gamot o lab test hangga’t wala pong go-signal ninyo. Salamat po, Doc!'
      : 'I will not change or stop any medication or lab test without your approval. Thank you, Doc!'
  );

  return lines.join('\n');
}

/**
 * Constructs a privacy-filtered DoctorBrief safe for Doctor View.
 * Unchecked conflicts, private shift hours, and private budget ranges are strictly omitted.
 */
export function buildDoctorBrief(params: {
  patientLabel: string;
  cardTone: Locale;
  patientMessageText: string;
  assessments: ConflictAssessment[];
  constraints: PatientConstraints;
  nowIso?: string;
}): DoctorBrief {
  const {
    patientLabel,
    cardTone,
    patientMessageText,
    assessments,
    constraints,
    nowIso = new Date().toISOString(),
  } = params;

  const sharedConflicts = assessments.filter(
    (assessment) => assessment.severity !== 'fits' && assessment.includeInDoctorNote
  );

  const surfacedDoctorLevers = deduplicate(
    sharedConflicts.flatMap((conflict) => {
      const rawLever =
        cardTone === 'tl'
          ? conflict.doctorLeverTl ?? conflict.doctorLeverEn
          : conflict.doctorLeverEn ?? conflict.doctorLeverTl;

      if (!rawLever) {
        return [];
      }

      return rawLever
        .split(LEVER_SEPARATOR)
        .map((part) => part.trim())
        .filter((part) => part.length > 0);
    })
  );

  const sharedShiftHours = getSharedShiftHours(constraints);
  const sharedBudgetRangeLabel = getSharedBudgetRangeLabel(constraints, cardTone);
  const fitsCount = assessments.filter((assessment) => assessment.severity === 'fits').length;

  return {
    briefId: `brief_${nowIso.replace(/[^0-9]/g, '').slice(0, 14) || 'demo'}`,
    patientLabel,
    sentAtIso: nowIso,
    cardTone,
    patientMessageText,
    sharedConflicts,
    surfacedDoctorLevers,
    ...(sharedShiftHours ? { sharedShiftHours } : {}),
    ...(sharedBudgetRangeLabel ? { sharedBudgetRangeLabel } : {}),
    totalItemsCount: assessments.length,
    fitsCount,
  };
}
