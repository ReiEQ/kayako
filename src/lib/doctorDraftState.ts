import type { CarePlan, ConflictAssessment, DoctorDraftState, Locale, PatientConstraints } from '@/types/kayako';

/** A saved draft applies only to the exact patient plan, constraints, and consent. */
export function doctorDraftInputKey(
  carePlan: CarePlan, assessments: ConflictAssessment[], constraints: PatientConstraints,
): string {
  return JSON.stringify([
    carePlan.id, carePlan.patientLabel, carePlan.items,
    carePlan.redFlagDetected, carePlan.redFlagMatchedTerms, assessments, constraints,
  ]);
}

export function doctorDraftKey(inputKey: string, tone: Locale): string {
  return JSON.stringify([inputKey, tone]);
}

/** Ignore unkeyed old sessions or stale/malformed saved drafts. */
export function resolveDoctorDraft(
  state: DoctorDraftState | null | undefined, inputKey: string, tone: Locale, offlineDraft: string,
) {
  const saved = state?.polished;
  const polished = saved?.key === inputKey && typeof saved.en === 'string' && saved.en.trim() &&
    typeof saved.tl === 'string' && saved.tl.trim() ? saved : null;
  const generatedDraft = polished ? polished[tone] : offlineDraft;
  const edit = state?.edited;
  const message = edit?.key === doctorDraftKey(inputKey, tone) && typeof edit.text === 'string'
    ? edit.text : generatedDraft;
  return { polished, generatedDraft, message, isRefined: polished !== null, isManuallyEdited: message !== generatedDraft };
}
