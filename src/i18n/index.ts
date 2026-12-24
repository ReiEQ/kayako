import type { Locale } from '../types/kayako';
import { en } from './en';
import { tl } from './tl';

export const DEFAULT_LOCALE: Locale = 'en';
export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'tl'] as const;

/**
 * Shared bilingual UI dictionary contract.
 * Locked in Phase 1A so Phase 1B (en.ts / tl.ts) and Phase 2 UI components share exact keys.
 */
export interface KayaKoDictionary {
  app: {
    brandName: string;
    tagline: string;
    demoBanner: string;
    clinicalSafetyNotice: string;
    resetDemo: string;
    rolePatient: string;
    roleDoctor: string;
    newBriefBadge: string;
    localeEn: string;
    localeTl: string;
  };
  redFlag: {
    title: string;
    description: string;
    emergencyCta: string;
    matchedTermsLabel: string;
  };
  steps: {
    step1Label: string;
    step2Label: string;
    step3Label: string;
    nextButton: string;
    backButton: string;
  };
  step1: {
    heading: string;
    subheading: string;
    tabPersonas: string;
    tabPaste: string;
    tabUpload: string;
    pastePlaceholder: string;
    pasteButton: string;
    uploadLabel: string;
    uploadHelper: string;
    sampleErxButton: string;
    extractingLabel: string;
    unreadableWarning: string;
    fallbackNotice: string;
    reviewHeading: string;
    addItemButton: string;
    removeItemLabel: string;
    continueButton: string;
  };
  step2: {
    heading: string;
    subheading: string;
    groupWorkSchedule: string;
    groupBudgetLevers: string;
    groupTravelAccess: string;
    groupHomeCaregiving: string;
    shiftToggleLabel: string;
    shiftStartLabel: string;
    shiftEndLabel: string;
    includeShiftInNote: string;
    budgetHeading: string;
    budgetHelper: string;
    includeBudgetInNote: string;
    optionalNoteLabel: string;
    optionalNotePlaceholder: string;
    checkFeasibilityButton: string;
  };
  step3: {
    heading: string;
    summaryFits: string;
    summaryScheduleClash: string;
    summaryCostBarrier: string;
    originalInstructionLabel: string;
    ruleCheckBadge: string;
    aiConsiderationBadge: string;
    includeInDoctorNote: string;
    doctorCardHeading: string;
    toneTaglish: string;
    toneEnglish: string;
    privacySharedLabel: string;
    privacyKeptPrivateLabel: string;
    copyButton: string;
    copiedFeedback: string;
    sendToDoctorButton: string;
    sentToDoctorFeedback: string;
    noConflictsMessage: string;
  };
  clinicianReply: {
    bannerTitle: string;
    subtitle: string;
    actionChipsLabel: string;
    doctorNoteLabel: string;
    repliedAtLabel: string;
  };
  doctorView: {
    heading: string;
    patientApprovedBanner: string;
    emptyStateTitle: string;
    emptyStateBody: string;
    surfacedLeversHeading: string;
    sharedContextHeading: string;
    shiftLabel: string;
    budgetLabel: string;
    itemsTableHeading: string;
    colInstruction: string;
    colBarrier: string;
    colQuestion: string;
    replyBuilderHeading: string;
    replyChipsHelper: string;
    replyNotePlaceholder: string;
    sendReplyButton: string;
    replySentFeedback: string;
  };
}

export type DictionaryRegistry = Record<Locale, KayaKoDictionary>;

export const DICTIONARIES: DictionaryRegistry = { en, tl };

/**
 * Selects the dictionary for the requested locale from a provided registry.
 */
export function selectDictionary(
  locale: Locale,
  dictionaries: DictionaryRegistry
): KayaKoDictionary {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

/**
 * Returns the complete KayaKo UI dictionary for the requested locale ('en' or 'tl').
 */
export function getDictionary(locale: Locale): KayaKoDictionary {
  return selectDictionary(locale, DICTIONARIES);
}
