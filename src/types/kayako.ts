export type Locale = 'en' | 'tl';
export type ActiveRoleView = 'patient' | 'doctor';
export type CarePlanSource =
  | 'persona_carlo'
  | 'persona_rosa'
  | 'pasted_text'
  | 'erx_image'
  | 'sample_erx';
export type CarePlanItemCategory = 'medication' | 'lab' | 'followup' | 'lifestyle';
export type MedicationCourseType =
  | 'short_course_antibiotic'
  | 'maintenance'
  | 'as_needed'
  | 'na';

export interface CarePlanItem {
  id: string;
  category: CarePlanItemCategory;
  name: string;                        // Short display name (e.g., "Metformin 500mg")
  originalInstruction: string;         // Verbatim clinician instruction (MUST always be preserved)
  frequencyPerDay?: number;            // e.g., 1, 2, 3
  requiresMeals?: boolean;             // "with meals" / "after meals"
  requiresFasting?: boolean;           // "fasting 8-12 hours"
  weekdayMorningOnly?: boolean;        // Lab/clinic windows typically requiring weekday AM visit
  requiresRefrigeration?: boolean;     // Insulin, reconstituted syrups (2-8°C)
  isBrandedOrHighCost?: boolean;       // Branded med or multi-panel lab likely to strain budget
  courseType?: MedicationCourseType;   // Relevant for "tingi / weekly buying" check
  inPersonVisitRequired?: boolean;     // Follow-up or procedure requiring travel
}

export interface CarePlan {
  id: string;
  source: CarePlanSource;
  patientLabel: string;                // Fictional display label, e.g., "Carlo (Fictional Demo)"
  diagnosisSummary?: string;           // Optional brief context, e.g., "Post-Consult Follow-Up Plan"
  rawInputText?: string;               // Original pasted text if provided
  items: CarePlanItem[];
  redFlagDetected: boolean;
  redFlagMatchedTerms: string[];
}

export type FrictionChipCategory =
  | 'work_schedule'
  | 'budget_levers'
  | 'travel_access'
  | 'home_caregiving';

export type FrictionChipId =
  // Work & Schedule
  | 'night_shift'
  | 'no_fixed_meals'
  | 'no_weekday_leave'
  // Action-Specific Budget Levers
  | 'prefer_generic'
  | 'space_out_labs'
  | 'buy_weekly_tingi'
  | 'need_public_philhealth_lab'
  | 'limit_repeat_visit_fees'
  // Travel & Access
  | 'far_from_clinic_lab'
  | 'hard_weekday_commute'
  // Home & Caregiving
  | 'no_fridge'
  | 'caregiving_duties'
  | 'hard_to_remember_midshift';

export type WeeklyBudgetRange =
  | 'prefer_not_to_share'
  | 'under_500'
  | '500_to_1500'
  | '1500_to_3000'
  | 'over_3000';

export interface ShiftHours {
  enabled: boolean;
  startTime: string;                   // 24h "HH:MM", e.g., "22:00"
  endTime: string;                     // 24h "HH:MM", e.g., "06:00"
}

export interface PatientConstraints {
  selectedChips: FrictionChipId[];
  shiftHours: ShiftHours;
  weeklyBudgetRange: WeeklyBudgetRange; // Defaults to 'prefer_not_to_share'
  includeShiftHoursInNote: boolean;     // Privacy checkbox for exact shift times
  includeBudgetRangeInNote: boolean;    // Privacy checkbox for peso range (default false)
  optionalNote: string;                 // Optional 1-line patient note (EN/Taglish)
}

export type ConflictSeverity = 'fits' | 'schedule_clash' | 'cost_access_barrier';
export type ConflictSource = 'rule_engine' | 'ai_consideration';

export interface ConflictAssessment {
  id: string;
  carePlanItemId: string;
  itemName: string;
  originalInstruction: string;         // Preserved verbatim
  severity: ConflictSeverity;
  source: ConflictSource;              // 'rule_engine' vs 'ai_consideration'
  matchedRuleIds: string[];            // e.g., ['RULE_01_SHIFT_MEALS']
  triggeredChips: FrictionChipId[];
  reasonEn: string;
  reasonTl: string;
  doctorLeverEn?: string;              // Concrete clinician lever surfaced in Doctor View
  doctorLeverTl?: string;
  draftQuestionEn?: string;            // Polite patient question for this conflict
  draftQuestionTl?: string;
  includeInDoctorNote: boolean;        // Per-barrier privacy checkbox (default true for conflicts)
}

export interface DoctorBrief {
  briefId: string;
  patientLabel: string;
  sentAtIso: string;
  cardTone: Locale;                    // 'tl' (Polite Taglish) or 'en' (English)
  patientMessageText: string;          // Final patient-edited discussion card
  /** Open the message by default if it includes a patient note or manual edits. */
  hasAdditionalPatientMessage?: boolean;
  sharedConflicts: ConflictAssessment[]; // STRICTLY filtered to includeInDoctorNote === true
  surfacedDoctorLevers: string[];      // Deduplicated clinician levers from shared conflicts/chips
  sharedShiftHours?: string;           // Included ONLY if shiftHours.enabled && includeShiftHoursInNote
  sharedBudgetRangeLabel?: string;     // Included ONLY if range !== 'prefer_not_to_share' && includeBudgetRangeInNote
  totalItemsCount: number;
  fitsCount: number;
}

export type ClinicianActionChipId =
  | 'discuss_simplified_dosing'
  | 'prioritize_urgent_lab'
  | 'offer_generic_option'
  | 'suggest_public_philhealth_lab'
  | 'clarify_tingi_refill_plan'
  | 'review_storage_safe_option'
  | 'schedule_quick_followup';

export interface ClinicianReply {
  repliedAtIso: string;
  selectedActionChips: ClinicianActionChipId[];
  doctorNote: string;
  /** Optional Phase 5 stretch goal: doctor-confirmed follow-up / lab event for .ics / Google Calendar export (never AI-altered med doses). */
  suggestedCalendarEvent?: {
    title: string;
    dateIso: string;      // "YYYY-MM-DD"
    time24?: string;      // Optional "HH:MM"
    durationMinutes?: number;
    locationOrNote?: string;
  };
}

export interface DoctorDraftState {
  edited: { key: string; text: string } | null;
  polished: { key: string; en: string; tl: string } | null;
}

export interface KayaKoSessionState {
  version: 1;
  locale: Locale;
  activeView: ActiveRoleView;
  currentStep: 1 | 2 | 3;
  carePlan: CarePlan | null;
  constraints: PatientConstraints;
  assessments: ConflictAssessment[];
  cardTone: Locale;
  editedDoctorCardText: string;
  /** Optional for sessions saved before keyed draft persistence was added. */
  doctorDraftState?: DoctorDraftState | null;
  sentBrief: DoctorBrief | null;
  clinicianReply: ClinicianReply | null;
}

// Additive metadata contracts shared between src/data/personas.ts, src/lib/feasibilityEngine.ts, and UI components.

export interface FrictionChipMeta {
  id: FrictionChipId;
  category: FrictionChipCategory;
  labelEn: string;
  labelTl: string;
  doctorLeverEn?: string;
  doctorLeverTl?: string;
}

export interface WeeklyBudgetOption {
  value: WeeklyBudgetRange;
  labelEn: string;
  labelTl: string;
}

export interface ClinicianActionChipMeta {
  id: ClinicianActionChipId;
  labelEn: string;
  labelTl: string;
}

export interface PersonaPreset {
  id: 'persona_carlo' | 'persona_rosa';
  name: string;
  subtitleEn: string;
  subtitleTl: string;
  carePlan: CarePlan;
  suggestedDemoChips: FrictionChipId[];
  suggestedShiftHours?: ShiftHours;
  suggestedBudgetRange?: WeeklyBudgetRange;
}
