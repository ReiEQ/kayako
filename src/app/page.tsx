'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import AppHeader from '@/components/AppHeader';
import { ClinicianReplyCard } from '@/components/ClinicianReplyCard';
import DoctorView from '@/components/DoctorView';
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
import type {
  ExtractCarePlanResponse,
  SupportedImageMimeType,
} from '@/lib/gemini';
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
  ClinicianReply,
  ConflictAssessment,
  DoctorBrief,
  DoctorDraftState,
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
    .map((line) => line.trim())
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

const ALLOWED_IMAGE_TYPES: readonly SupportedImageMimeType[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

function buildSampleErxPlan(): CarePlan {
  const items: CarePlanItem[] = [
    {
      id: 'sample_erx_1',
      category: 'medication',
      name: 'Amoxicillin 500mg',
      originalInstruction: 'Amoxicillin 500mg 3 times a day with meals for 7 days.',
      frequencyPerDay: 3,
      requiresMeals: true,
      courseType: 'short_course_antibiotic',
    },
    {
      id: 'sample_erx_2',
      category: 'lab',
      name: 'Fasting Blood Sugar (FBS) & CBC',
      originalInstruction: 'Fasting Blood Sugar & CBC on a weekday morning.',
      requiresFasting: true,
      weekdayMorningOnly: true,
    },
    {
      id: 'sample_erx_3',
      category: 'followup',
      name: '1-Week Clinic Follow-Up',
      originalInstruction: 'Return for a face-to-face follow-up in 1 week.',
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
  const [isExtracting, setIsExtracting] = useState(false);
  // Ignore extraction responses after reset or replacement.
  const extractionVersion = useRef(0);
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
    if (isExtracting && step !== 1) return;
    setSession((prev) => {
      if (step === 3 && (!prev.carePlan || prev.assessments.length === 0)) {
        return prev;
      }
      return { ...prev, currentStep: step };
    });
  };

  const canNavigateToStep = (step: 1 | 2 | 3): boolean => {
    if (step === 1) return true;
    if (isExtracting) return false;
    if (step === 2) return Boolean(session.carePlan && session.carePlan.items.length > 0);
    return Boolean(session.carePlan && session.assessments.length > 0);
  };

  const handleSelectPersona = (preset: PersonaPreset) => {
    extractionVersion.current++;
    setIsExtracting(false);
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
      doctorDraftState: null,
      sentBrief: null,
      clinicianReply: null,
    }));
  };

  const handleExtractText = async (rawText: string) => {
    const requestVersion = ++extractionVersion.current;
    setIsExtracting(true);
    setExtractionWarning(null);
    setUsedFallback(false);

    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'text', text: rawText }),
      });

      if (!response.ok) {
        throw new Error(`Extract request failed with ${response.status}`);
      }

      const data = (await response.json()) as ExtractCarePlanResponse;
      if (requestVersion !== extractionVersion.current) return;
      setUsedFallback(Boolean(data.usedFallback));

      if (data.items.length === 0) {
        setExtractionWarning(
          session.locale === 'tl'
            ? 'Walang nabasang malinaw na tagubilin. Subukang ihiwalay sa bawat linya o magdagdag ng item.'
            : 'No clear instructions were found. Try putting each instruction on its own line or adding an item manually.'
        );
        return;
      }

      setSession((prev) => ({
        ...prev,
        carePlan: {
          id: `plan_paste_${Date.now()}`,
          source: 'pasted_text',
          patientLabel: 'Patient',
          rawInputText: rawText,
          items: data.items,
          redFlagDetected: Boolean(data.redFlagDetected),
          redFlagMatchedTerms: data.redFlagMatchedTerms ?? [],
        },
        assessments: [],
        editedDoctorCardText: '',
        doctorDraftState: null,
        sentBrief: null,
        clinicianReply: null,
      }));
    } catch {
      if (requestVersion !== extractionVersion.current) return;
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
        doctorDraftState: null,
        sentBrief: null,
        clinicianReply: null,
      }));
    } finally {
      if (requestVersion === extractionVersion.current) setIsExtracting(false);
    }
  };

  const handleExtractImage = async (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type as SupportedImageMimeType)) {
      setUsedFallback(false);
      setExtractionWarning(
        session.locale === 'tl'
          ? 'Gumamit ng PNG, JPEG, o WebP na larawan lamang.'
          : 'Please upload a PNG, JPEG, or WebP image.'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setUsedFallback(false);
      setExtractionWarning(
        session.locale === 'tl'
          ? 'Masyadong malaki ang larawan (max 4 MB). Gumamit ng mas maliit na file.'
          : 'Image is too large (max 4 MB). Please choose a smaller file.'
      );
      return;
    }

    const requestVersion = ++extractionVersion.current;
    setIsExtracting(true);
    setExtractionWarning(null);
    setUsedFallback(false);

    try {
      const imageBase64 = await blobToBase64(file);
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'image',
          imageBase64,
          imageMimeType: file.type as SupportedImageMimeType,
        }),
      });

      if (!response.ok) {
        throw new Error(`Image extract failed with ${response.status}`);
      }

      const data = (await response.json()) as ExtractCarePlanResponse;
      if (requestVersion !== extractionVersion.current) return;
      setUsedFallback(Boolean(data.usedFallback));

      if (data.unreadableWarning || data.items.length === 0) {
        setExtractionWarning(
          data.usedFallback
            ? session.locale === 'tl'
              ? 'Hindi available ang image reading ngayon. I-paste na lang ang text o subukan ang Sample e-Rx.'
              : 'Image extraction is currently unavailable. Please paste the text or try the Sample e-Rx.'
            : dictionary.step1.unreadableWarning
        );
        return;
      }

      setSession((prev) => ({
        ...prev,
        carePlan: {
          id: `plan_erx_${Date.now()}`,
          source: 'erx_image',
          patientLabel: 'Digital e-Rx',
          diagnosisSummary: file.name,
          items: data.items,
          redFlagDetected: Boolean(data.redFlagDetected),
          redFlagMatchedTerms: data.redFlagMatchedTerms ?? [],
        },
        assessments: [],
        editedDoctorCardText: '',
        doctorDraftState: null,
        sentBrief: null,
        clinicianReply: null,
      }));
    } catch {
      if (requestVersion !== extractionVersion.current) return;
      setUsedFallback(true);
      setExtractionWarning(
        session.locale === 'tl'
          ? 'Hindi mabasa ang larawan sa ngayon. Subukan ang Paste Text o Sample e-Rx.'
          : 'Could not process the image right now. Please try Paste Text or the Sample e-Rx.'
      );
    } finally {
      if (requestVersion === extractionVersion.current) setIsExtracting(false);
    }
  };

  const handleTrySampleErx = async () => {
    const requestVersion = ++extractionVersion.current;
    setIsExtracting(true);
    setExtractionWarning(null);
    setUsedFallback(false);

    try {
      const imageRes = await fetch('/samples/fictional-erx-sample.png');
      if (!imageRes.ok) {
        throw new Error('Could not load sample e-Rx image.');
      }

      const blob = await imageRes.blob();
      const imageBase64 = await blobToBase64(blob);
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'image',
          imageBase64,
          imageMimeType: 'image/png',
          isSampleErx: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Sample e-Rx extract failed with ${response.status}`);
      }

      const data = (await response.json()) as ExtractCarePlanResponse;
      if (requestVersion !== extractionVersion.current) return;
      if (data.items.length === 0) {
        throw new Error('Sample e-Rx extraction returned no items.');
      }

      setUsedFallback(Boolean(data.usedFallback));
      setSession((prev) => ({
        ...prev,
        carePlan: {
          id: 'plan_sample_erx',
          source: 'sample_erx',
          patientLabel: 'Sample Patient',
          diagnosisSummary: 'Printed digital care plan sample',
          items: data.items,
          redFlagDetected: Boolean(data.redFlagDetected),
          redFlagMatchedTerms: data.redFlagMatchedTerms ?? [],
        },
        assessments: [],
        editedDoctorCardText: '',
        doctorDraftState: null,
        sentBrief: null,
        clinicianReply: null,
      }));
    } catch {
      if (requestVersion !== extractionVersion.current) return;
      setUsedFallback(true);
      setSession((prev) => ({
        ...prev,
        carePlan: buildSampleErxPlan(),
        assessments: [],
        editedDoctorCardText: '',
        doctorDraftState: null,
        sentBrief: null,
        clinicianReply: null,
      }));
    } finally {
      if (requestVersion === extractionVersion.current) setIsExtracting(false);
    }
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
        editedDoctorCardText: '',
        doctorDraftState: null,
      };
    });
  };

  const handleChangeConstraints = (constraints: PatientConstraints) => {
    setSession((prev) => {
      if (JSON.stringify(prev.constraints) === JSON.stringify(constraints)) {
        return prev;
      }

      // Results belong to the previous inputs. Require a fresh feasibility check.
      return {
        ...prev,
        constraints,
        assessments: [],
        editedDoctorCardText: '',
        doctorDraftState: null,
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
      doctorDraftState: null,
      currentStep: 3,
    }));
  };

  const handleDoctorDraftChange = (
    doctorDraftState: DoctorDraftState | null,
    editedDoctorCardText: string,
    nextAssessments?: ConflictAssessment[],
  ) => {
    // Update consent and its corresponding draft in a single session update.
    setSession((prev) => ({
      ...prev,
      ...(nextAssessments ? { assessments: nextAssessments } : {}),
      doctorDraftState,
      editedDoctorCardText,
    }));
  };

  const handleSendToDoctor = (brief: DoctorBrief) => {
    setSession((prev) => ({
      ...prev,
      sentBrief: brief,
      clinicianReply: null,
    }));
    setHasUnreadBrief(true);
  };

  const handleClinicianReply = (reply: ClinicianReply) => {
    setSession((prev) => ({
      ...prev,
      clinicianReply: reply,
    }));
  };

  const handleReset = () => {
    extractionVersion.current++;
    setIsExtracting(false);
    const fresh = clearSessionState();
    setSession((prev) => ({ ...fresh, locale: prev.locale }));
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
                isExtracting={isExtracting}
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
                onChangeConstraints={handleChangeConstraints}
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
                draftState={session.doctorDraftState ?? null}
                onDoctorDraftChange={handleDoctorDraftChange}
                onCardToneChange={(cardTone) =>
                  setSession((prev) => ({ ...prev, cardTone }))
                }
                onSendToDoctor={handleSendToDoctor}
                onBack={() => handleStepSelect(2)}
                onReset={handleReset}
                clinicianReplySlot={
                  session.clinicianReply ? (
                    <ClinicianReplyCard
                      locale={session.locale}
                      dictionary={dictionary}
                      reply={session.clinicianReply}
                    />
                  ) : undefined
                }
              />
            )}
          </>
        ) : (
          <DoctorView
            locale={session.locale}
            dictionary={dictionary}
            sentBrief={session.sentBrief}
            onSendReply={handleClinicianReply}
            onBackToPatient={() =>
              setSession((prev) => ({
                ...prev,
                activeView: 'patient',
                currentStep: prev.assessments.length > 0 ? 3 : prev.currentStep,
              }))
            }
          />
        )}
      </main>
    </div>
  );
}
