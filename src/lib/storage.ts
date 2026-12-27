import type { KayaKoSessionState, PatientConstraints } from '@/types/kayako';

export const KAYAKO_STORAGE_KEY = 'kayako_session_v1' as const;

export function createDefaultConstraints(): PatientConstraints {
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
  };
}

export function createDefaultSessionState(): KayaKoSessionState {
  return {
    version: 1,
    locale: 'en',
    activeView: 'patient',
    currentStep: 1,
    carePlan: null,
    constraints: createDefaultConstraints(),
    assessments: [],
    cardTone: 'tl',
    editedDoctorCardText: '',
    doctorDraftState: null,
    sentBrief: null,
    clinicianReply: null,
  };
}

/**
 * Loads the persisted KayaKo session safely.
 * Returns defaults during server-side rendering (SSR) or if storage is missing/corrupted.
 */
export function loadSessionState(): KayaKoSessionState {
  const defaults = createDefaultSessionState();

  if (typeof window === 'undefined') {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(KAYAKO_STORAGE_KEY);
    if (!raw) {
      return defaults;
    }

    const parsed = JSON.parse(raw) as Partial<KayaKoSessionState> | null;
    if (!parsed || parsed.version !== 1) {
      return defaults;
    }

    const defaultConstraints = createDefaultConstraints();
    const parsedConstraints = parsed.constraints;

    return {
      ...defaults,
      ...parsed,
      version: 1,
      constraints: {
        ...defaultConstraints,
        ...(parsedConstraints ?? {}),
        shiftHours: {
          ...defaultConstraints.shiftHours,
          ...(parsedConstraints?.shiftHours ?? {}),
        },
        selectedChips: Array.isArray(parsedConstraints?.selectedChips)
          ? parsedConstraints.selectedChips
          : defaultConstraints.selectedChips,
      },
      assessments: Array.isArray(parsed.assessments) ? parsed.assessments : defaults.assessments,
    };
  } catch {
    return defaults;
  }
}

/**
 * Persists the current KayaKo session to localStorage.
 * Safely no-ops during SSR or when browser storage is unavailable/full.
 */
export function saveSessionState(state: KayaKoSessionState): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(KAYAKO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode access errors so the demo UI stays responsive.
  }
}

/**
 * Clears the persisted session and returns a fresh default state.
 */
export function clearSessionState(): KayaKoSessionState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(KAYAKO_STORAGE_KEY);
    } catch {
      // Ignore storage access errors in restricted browser modes.
    }
  }

  return createDefaultSessionState();
}
