'use client';

import { useEffect, useMemo, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import RedFlagBanner from '@/components/RedFlagBanner';
import Step1CarePlan from '@/components/Step1CarePlan';
import Step2DailyLife from '@/components/Step2DailyLife';
import Step3Results from '@/components/Step3Results';
import StepIndicator from '@/components/StepIndicator';
import { detectRedFlags } from '@/data/redFlags';
import { getDictionary } from '@/i18n';
import {
  evaluateCarePlan,
  generateOfflineDoctorCard,
} from '@/lib/feasibilityEngine';
import {
  clearSessionState,
  createDefaultConstraints,
  createDefaultSessionState,
  loadSessionState,
  saveSessionState,
} from '@/lib/storage';
import type {
  ActiveRoleView,
  CarePlan,
  CarePlanItem,
  CarePlanItemCategory,
  ConflictAssessment,
  DoctorBrief,
  KayaKoSessionState,
  Locale,
  PatientConstraints,
  PersonaPreset,
} from '@/types/kayako';

function inferCategoryFromLine(line: string): CarePlanItemCategory {
  if (/\b(mg|ml|tablet|tab|capsule|cap|insulin|syrup|drop|antibiotic|twice daily|once daily|times a day|with meals|3x|2x|1x)\b/i.test(line)) {
    return 'medication';
  }
  if (/\b(lab|fbs|fasting|blood|cbc|hba1c|urinalysis|creatinine|lipid|x-ray|test|panel)\b/i.test(line)) {
    return 'lab';
  }
  if (/\b(follow-up|follow up|balik|clinic visit|return|check-in|check in|consult)\b/i.test(line)) {
    return 'followup';
  }
  return 'lifestyle';
}

function parsePastedCarePlan(rawText: string): CarePlanItem[] {
  const lines = rawText
    .split(/\r?\n|;/)
    .map((line) => line.replace(/^[-•*\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 3);

  return lines.map((line, index) => {
    const category = inferCategoryFromLine(line);
    const freqMatch = line.match(/\b([1-4])\s*(?:x|times)\b/i);
    const frequencyPerDay = freqMatch
      ? Number(freqMatch[1])
      : /\b(three times|thrice)\b/i.test(line)
        ? 3
        : /\b(twice|two times)\b/i.test(line)
          ? 2
          : /\bonce\b/i.test(line)
            ? 1
            : undefined;

    const namePart = line.split(/[:(]/)[0].trim();
    const shortName =
      namePart.length > 48 ? `${namePart.slice(0, 45).trim()}…` : namePart;

    return {
      id: `pasted_${index + 1}`,
      category,
      name: shortName || line.slice(0, 40),
      originalInstruction: line,
      ...(frequencyPerDay ? { frequencyPerDay } : {}),
      ...(category === 'medication' && /\b(meal|meals|breakfast|lunch|dinner|kain)\b/i.test(line)
        ? { requiresMeals: true }
        : {}),
      ...(category === 'lab' && /\b(fast|fasting|ayuno)\b/i.test(line)
        ? { requiresFasting: true }
        : {}),
      ...(category === 'lab' && /\b(weekday|morning|am|umaga)\b/i.test(line)
        ? { weekdayMorningOnly: true }
        : {}),
      ...(category === 'medication' && /\b(refrigerat|fridge|ref|2[–-]8|cold storage)\b/i.test(line)
        ? { requiresRefrigeration: true }
        : {}),
      ...(category === 'medication' && /\b(antibiotic|amoxic|co-amox|7 days|full course)\b/i.test(line)
        ? { courseType: 'short_course_antibiotic' as const }
        : {}),
      ...(category === 'followup' && /\b(in-person|face-to-face|clinic|return)\b/i.test(line)
        ? { inPersonVisitRequired: true }
        : {}),
    };
  });
}

function buildSampleErxPlan(): CarePlan {
  const items: CarePlanItem[] = [
    {
      id: 'sample_erx_1',
      category: 'medication',
      name: 'Amoxicillin 500mg',
      originalInstruction: 'Take Amoxicillin 500mg capsule 3 times a day with meals for 7 full days.',
      frequencyPerDay: 3,
      requiresMeals: true,
      courseType: 'short_course_antibiotic',
    },
    {
      id: 'sample_erx_2',
      category: 'lab',
      name: 'Fasting Blood Sugar (FBS) & CBC',
      originalInstruction: 'Complete Fasting Blood Sugar (FBS) and CBC on a weekday morning (fast 8–10 hours).',
      requiresFasting: true,
      weekdayMorningOnly: true,
      isBrandedOrHighCost: true,
    },
    {
      id: 'sample_erx_3',
      category: 'followup',
      name: '1-Week Clinic Follow-Up',
      originalInstruction: 'Return for a clinic follow-up in 1 week to review lab results and symptoms.',
      inPersonVisitRequired: true,
    },
  ];

  return {
    id: 'plan_sample_erx',
    source: 'sample_erx',
    patientLabel: 'Sample Patient',
    diagnosisSummary: 'Printed digital care plan sample',
    items,
    redFlagDetected: false,
    redFlagMatchedTerms: [],
  };
}

export default function Home() {
  const [session, setSession] = useState<KayaKoSessionState>(() =>
    createDefaultSessionState()
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [hasUnreadBrief, setHasUnreadBrief] = useState(false);
  const [extractionWarning, setExtractionWarning] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  useEffect(() => {
    const loaded = loadSessionState();
    setSession(loaded);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (isHydrated) {
      saveSessionState(session);
    }
  }, [session, isHydrated]);

  const dictionary = getDictionary(session.locale);

  const combinedRedFlagTerms = useMemo(() => {
    const noteFlags = detectRedFlags(session.constraints.optionalNote).redFlagMatchedTerms;
    const planFlags = session.carePlan?.redFlagMatchedTerms ?? [];
    return Array.from(new Set([...planFlags, ...noteFlags]));
  }, [session.carePlan?.redFlagMatchedTerms, session.constraints.optionalNote]);

  const handleLocaleChange = (locale: Locale) => {
    setSession((prev) => ({ ...prev, locale }));
  };

  const handleViewChange = (activeView: ActiveRoleView) => {
    if (activeView === 'doctor') {
      setHasUnreadBrief(false);
    }
    setSession((prev) => ({ ...prev, activeView }));
  };

  const handleStepSelect = (step: 1 | 2 | 3) => {
    setSession((prev) => ({ ...prev, currentStep: step }));
  };

  const canNavigateToStep = (step: 1 | 2 | 3): boolean => {
    if (step === 1) return true;
    if (step === 2) return Boolean(session.carePlan && session.carePlan.items.length > 0);
    return Boolean(session.carePlan && session.assessments.length > 0);
  };

  const handleSelectPersona = (preset: PersonaPreset) => {
    setExtractionWarning(null);
    setUsedFallback(false);
    const defaultConstraints = createDefaultConstraints();
    const nextConstraints: PatientConstraints = {
      ...defaultConstraints,
      selectedChips: [...preset.suggestedDemoChips],
      shiftHours: preset.suggestedShiftHours
        ? { ...preset.suggestedShiftHours }
        : defaultConstraints.shiftHours,
      weeklyBudgetRange: preset.suggestedBudgetRange ?? 'prefer_not_to_share',
      includeShiftHoursInNote: Boolean(preset.suggestedShiftHours?.enabled),
      // Privacy by default: never auto-share peso range with Doctor View.
      includeBudgetRangeInNote: false,
    };

    setSession((prev) => ({
      ...prev,
      carePlan: preset.carePlan,
      constraints: nextConstraints,
      assessments: [],
      editedDoctorCardText: '',
      sentBrief: null,
      clinicianReply: null,
    }));
  };

  const handleExtractText = (rawText: string) => {
    const flags = detectRedFlags(rawText);
    const items = parsePastedCarePlan(rawText);

    if (items.length === 0) {
      setExtractionWarning(
        session.locale === 'tl'
          ? 'Walang nabasang malinaw na tagubilin. Subukang ihiwalay sa bawat linya o magdagdag ng item.'
          : 'No clear instructions were found. Try putting each instruction on its own line or adding an item manually.'
      );
      return;
    }

    setExtractionWarning(null);
    setUsedFallback(true);
    setSession((prev) => ({
      ...prev,
      carePlan: {
        id: `plan_paste_${Date.now()}`,
        source: 'pasted_text',
        patientLabel: 'Patient',
        rawInputText: rawText,
        items,
        redFlagDetected: flags.redFlagDetected,
        redFlagMatchedTerms: flags.redFlagMatchedTerms,
      },
      assessments: [],
      editedDoctorCardText: '',
      sentBrief: null,
      clinicianReply: null,
    }));
  };

  const handleExtractImage = () => {
    setUsedFallback(false);
    setExtractionWarning(
      session.locale === 'tl'
        ? 'Ikokonekta ang image reading sa Gemini Vision sa Phase 4. Gamitin muna ang Paste Text o Sample e-Rx.'
        : 'Image extraction connects to Gemini Vision in Phase 4 — use Paste Text or Sample e-Rx for now.'
    );
  };

  const handleTrySampleErx = () => {
    setExtractionWarning(null);
    setUsedFallback(false);
    setSession((prev) => ({
      ...prev,
      carePlan: buildSampleErxPlan(),
      assessments: [],
      editedDoctorCardText: '',
      sentBrief: null,
      clinicianReply: null,
    }));
  };

  const handleUpdateItems = (items: CarePlanItem[]) => {
    setSession((prev) => {
      if (!prev.carePlan) return prev;
      const combinedText = [
        prev.carePlan.rawInputText ?? '',
        ...items.map((item) => item.originalInstruction),
      ].join('\n');
      const flags = detectRedFlags(combinedText);

      return {
        ...prev,
        carePlan: {
          ...prev.carePlan,
          items,
          redFlagDetected: flags.redFlagDetected,
          redFlagMatchedTerms: flags.redFlagMatchedTerms,
        },
        assessments: [],
      };
    });
  };

  const handleCheckFeasibility = () => {
    if (!session.carePlan || session.carePlan.items.length === 0) return;

    const assessments = evaluateCarePlan(session.carePlan.items, session.constraints);
    const editedDoctorCardText = generateOfflineDoctorCard({
      patientLabel: session.carePlan.patientLabel,
      tone: session.cardTone,
      assessments,
      constraints: session.constraints,
    });

    setSession((prev) => ({
      ...prev,
      assessments,
      editedDoctorCardText,
      currentStep: 3,
    }));
  };

  const handleChangeAssessments = (next: ConflictAssessment[]) => {
    setSession((prev) => ({ ...prev, assessments: next }));
  };

  const handleSendToDoctor = (brief: DoctorBrief) => {
    setSession((prev) => ({
      ...prev,
      sentBrief: brief,
    }));
    setHasUnreadBrief(true);
  };

  const handleReset = () => {
    const fresh = clearSessionState();
    setSession(fresh);
    setHasUnreadBrief(false);
    setExtractionWarning(null);
    setUsedFallback(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <AppHeader
        locale={session.locale}
        activeView={session.activeView}
        hasUnreadBrief={hasUnreadBrief}
        dictionary={dictionary}
        onLocaleChange={handleLocaleChange}
        onViewChange={handleViewChange}
        onReset={handleReset}
      />

      {session.activeView === 'patient' && (
        <StepIndicator
          currentStep={session.currentStep}
          canNavigateToStep={canNavigateToStep}
          onStepSelect={handleStepSelect}
          dictionary={dictionary}
        />
      )}

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 py-6">
        {session.activeView === 'patient' ? (
          <>
            <RedFlagBanner
              matchedTerms={combinedRedFlagTerms}
              dictionary={dictionary}
            />

            {session.currentStep === 1 && (
              <Step1CarePlan
                locale={session.locale}
                dictionary={dictionary}
                carePlan={session.carePlan}
                extractionWarning={extractionWarning}
                usedFallback={usedFallback}
                onSelectPersona={handleSelectPersona}
                onExtractText={handleExtractText}
                onExtractImage={handleExtractImage}
                onTrySampleErx={handleTrySampleErx}
                onUpdateItems={handleUpdateItems}
                onContinue={() => handleStepSelect(2)}
              />
            )}

            {session.currentStep === 2 && (
              <Step2DailyLife
                locale={session.locale}
                dictionary={dictionary}
                constraints={session.constraints}
                onChangeConstraints={(constraints) =>
                  setSession((prev) => ({ ...prev, constraints }))
                }
                onBack={() => handleStepSelect(1)}
                onCheckFeasibility={handleCheckFeasibility}
              />
            )}

            {session.currentStep === 3 && session.carePlan && (
              <Step3Results
                locale={session.locale}
                dictionary={dictionary}
                carePlan={session.carePlan}
                constraints={session.constraints}
                assessments={session.assessments}
                cardTone={session.cardTone}
                onChangeAssessments={handleChangeAssessments}
                onCardToneChange={(cardTone) =>
                  setSession((prev) => ({ ...prev, cardTone }))
                }
                onDoctorCardTextChange={(editedDoctorCardText) =>
                  setSession((prev) => ({ ...prev, editedDoctorCardText }))
                }
                onSendToDoctor={handleSendToDoctor}
                onBack={() => handleStepSelect(2)}
                onReset={handleReset}
              />
            )}
          </>
        ) : !session.sentBrief ? (
          <section className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center shadow-xs">
            <h1 className="text-lg font-bold text-[#0F172A]">
              {dictionary.doctorView.emptyStateTitle}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#475569]">
              {dictionary.doctorView.emptyStateBody}
            </p>
            <button
              type="button"
              onClick={() => handleViewChange('patient')}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#0F766E] bg-white px-5 text-sm font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA]"
            >
              {session.locale === 'tl' ? '← Bumalik sa Patient View' : '← Go to Patient View'}
            </button>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                {dictionary.doctorView.heading}
              </h1>
              <p className="text-sm text-[#475569]">
                {dictionary.doctorView.patientApprovedBanner} ·{' '}
                {session.sentBrief.sharedConflicts.length}{' '}
                {session.sentBrief.sharedConflicts.length === 1 ? 'barrier' : 'barriers'} shared
              </p>
            </div>

            <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4 text-sm text-[#0F766E]">
              <p className="font-bold">{dictionary.doctorView.patientApprovedBanner}</p>
              <p className="mt-1 text-xs leading-5">
                {session.locale === 'tl'
                  ? 'Ang mga barrier lang na pinili ng pasyente ang makikita dito. Hindi lumalabas ang mga naka-keep private.'
                  : 'Only barriers explicitly approved by the patient appear here. Unchecked private items and hidden budgets never reach Doctor View.'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {session.sentBrief.patientLabel}
                </h2>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {session.sentBrief.sharedShiftHours && (
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#334155]">
                      {dictionary.doctorView.shiftLabel}: {session.sentBrief.sharedShiftHours}
                    </span>
                  )}
                  <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#475569]">
                    {dictionary.doctorView.budgetLabel}:{' '}
                    {session.sentBrief.sharedBudgetRangeLabel ??
                      (session.locale === 'tl' ? 'Hindi ibinahagi' : 'Not shared')}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {dictionary.doctorView.surfacedLeversHeading}
                </h2>
                {session.sentBrief.surfacedDoctorLevers.length === 0 ? (
                  <p className="text-xs text-[#475569]">
                    {session.locale === 'tl' ? 'Walang napiling lever.' : 'No levers surfaced.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {session.sentBrief.surfacedDoctorLevers.map((lever) => (
                      <span
                        key={lever}
                        className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]"
                      >
                        {lever}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {session.sentBrief.sharedConflicts.length > 0 && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
                <div className="border-b border-[#E2E8F0] px-4 py-3">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {dictionary.doctorView.itemsTableHeading} (
                    {session.sentBrief.sharedConflicts.length})
                  </h2>
                </div>
                <ul className="divide-y divide-[#E2E8F0]">
                  {session.sentBrief.sharedConflicts.map((conflict) => (
                    <li key={conflict.id} className="space-y-1.5 px-4 py-3">
                      <p className="text-sm font-bold text-[#0F172A]">{conflict.itemName}</p>
                      <p className="text-xs font-semibold text-[#0F766E]">
                        {session.sentBrief?.cardTone === 'tl'
                          ? conflict.draftQuestionTl ?? conflict.reasonTl
                          : conflict.draftQuestionEn ?? conflict.reasonEn}
                      </p>
                      <p className="text-xs text-[#475569]">
                        {conflict.originalInstruction}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {session.locale === 'tl' ? 'Mensahe ng Pasyente' : 'Patient’s Approved Message'}
              </h2>
              <p className="whitespace-pre-line rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm leading-6 text-[#1E293B]">
                {session.sentBrief.patientMessageText}
              </p>
              <p className="text-xs text-[#475569]">
                {session.locale === 'tl'
                  ? 'Paparating ang Quick Clinician Reply Builder sa Phase 3A.'
                  : 'Full Quick Clinician Reply Builder & Calendar export connect in Phase 3A.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleViewChange('patient')}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] transition-colors hover:bg-slate-50"
            >
              {session.locale === 'tl' ? '← Bumalik sa Patient View' : '← Back to Patient View'}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
