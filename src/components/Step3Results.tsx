'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { detectRedFlags } from '@/data/redFlags';
import type { KayaKoDictionary } from '@/i18n';
import { buildDoctorBrief, generateOfflineDoctorCard } from '@/lib/feasibilityEngine';
import type {
  CarePlan,
  ConflictAssessment,
  ConflictSeverity,
  DoctorBrief,
  Locale,
  PatientConstraints,
} from '@/types/kayako';
import RedFlagBanner from './RedFlagBanner';

export interface Step3ResultsProps {
  locale: Locale;
  dictionary: KayaKoDictionary;
  carePlan: CarePlan;
  constraints: PatientConstraints;
  assessments: ConflictAssessment[];
  cardTone: Locale;
  onChangeAssessments: (next: ConflictAssessment[]) => void;
  onCardToneChange: (tone: Locale) => void;
  onDoctorCardTextChange?: (text: string) => void;
  onSendToDoctor: (brief: DoctorBrief) => void;
  onBack: () => void;
  onReset: () => void;
  /** Phase 3A: render the actual clinician-approved reply in this slot. */
  clinicianReplySlot?: ReactNode;
}

const severityStyles: Record<ConflictSeverity, string> = {
  fits: 'border-kayako-fits-border bg-kayako-fits-soft text-kayako-fits',
  schedule_clash: 'border-kayako-schedule-border bg-kayako-schedule-soft text-kayako-schedule',
  cost_access_barrier: 'border-kayako-cost-border bg-kayako-cost-soft text-kayako-cost',
};

// Keep internal engine IDs out of patient-facing copy.
const ruleLabels: Record<string, [string, string]> = {
  RULE_01_SHIFT_MEALS: ['Schedule', 'Schedule'],
  RULE_02_MIDSHIFT_FORGET: ['Schedule', 'Schedule'],
  RULE_03_WEEKDAY_LAB: ['Schedule', 'Schedule'],
  RULE_04_NO_FRIDGE: ['Storage', 'Storage'],
  RULE_05_GENERIC_LEVER: ['Cost', 'Gastos'],
  RULE_06_TINGI_COURSE: ['Refills', 'Refills'],
  RULE_07_SPACE_LABS: ['Cost', 'Gastos'],
  RULE_08_PUBLIC_LAB: ['Travel & Access', 'Biyahe at Access'],
  RULE_09_FOLLOWUP_TRAVEL: ['Travel & Access', 'Biyahe at Access'],
  RULE_10_LIFESTYLE_SHIFT: ['Daily routine', 'Routine'],
};

const pillClass = 'inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-tight';
const actionClass = 'flex min-h-11 flex-1 items-center justify-center rounded-[10px] border border-kayako-primary px-3 py-2 text-center text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

function StatusPill({ severity, children }: { severity: ConflictSeverity; children: ReactNode }) {
  return <span className={`${pillClass} ${severityStyles[severity]}`}>{children}</span>;
}

function ConflictCard({
  assessment,
  locale,
  dictionary,
  onToggle,
}: {
  assessment: ConflictAssessment;
  locale: Locale;
  dictionary: KayaKoDictionary;
  onToggle: () => void;
}) {
  const tl = locale === 'tl';
  const fits = assessment.severity === 'fits';
  const privateCard = !fits && !assessment.includeInDoctorNote;
  const status = {
    fits: dictionary.step3.summaryFits,
    schedule_clash: dictionary.step3.summaryScheduleClash,
    cost_access_barrier: tl ? 'Gastos / Access' : 'Cost / Access',
  }[assessment.severity];
  const labels = Array.from(new Set(assessment.matchedRuleIds.flatMap((id) => {
    const label = ruleLabels[id];
    return label ? [label[tl ? 1 : 0]] : [];
  })));
  const sourceLabel = assessment.source === 'ai_consideration'
    ? dictionary.step3.aiConsiderationBadge
    : [dictionary.step3.ruleCheckBadge, labels.join(' & ')].filter(Boolean).join(' · ');

  return (
    <article className={`space-y-2 rounded-kayako-card border p-3 ${
      privateCard ? 'border-dashed border-slate-400 bg-slate-50' : 'border-kayako-border bg-white'
    }`}>
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <h2 className="min-w-0 break-words text-sm font-bold text-foreground">{assessment.itemName}</h2>
        <StatusPill severity={assessment.severity}>{status}</StatusPill>
      </div>
      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-kayako-muted">
        <span className="sr-only">{dictionary.step3.originalInstructionLabel}: </span>
        {assessment.originalInstruction}
      </p>
      {!fits && (
        <p className="break-words text-xs leading-relaxed text-kayako-muted">
          {tl ? assessment.reasonTl : assessment.reasonEn}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 text-xs font-medium text-kayako-muted">{sourceLabel}</span>
        {!fits && (
          <button
            type="button"
            role="switch"
            aria-checked={assessment.includeInDoctorNote}
            aria-label={`${dictionary.step3.includeInDoctorNote}: ${assessment.itemName}`}
            onClick={onToggle}
            className={`${pillClass} min-h-9 transition-colors ${
              privateCard
                ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'border-kayako-teal-border bg-kayako-teal-soft text-kayako-primary hover:bg-teal-100'
            }`}
          >
            {privateCard
              ? (tl ? 'Pribado' : 'Kept Private')
              : (tl ? 'Ibahagi kay Doc ✓' : 'Shared with Doc ✓')}
          </button>
        )}
      </div>
    </article>
  );
}

export default function Step3Results({
  locale,
  dictionary,
  carePlan,
  constraints,
  assessments,
  cardTone,
  onChangeAssessments,
  onCardToneChange,
  onDoctorCardTextChange,
  onSendToDoctor,
  onBack,
  onReset,
  clinicianReplySlot,
}: Step3ResultsProps) {
  const tl = locale === 'tl';
  const messageId = useId();
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const [edited, setEdited] = useState<{ key: string; text: string } | null>(null);
  const [feedback, setFeedback] = useState<{ key: string; text: string } | null>(null);

  const counts = {
    fits: assessments.filter((item) => item.severity === 'fits').length,
    schedule_clash: assessments.filter((item) => item.severity === 'schedule_clash').length,
    cost_access_barrier: assessments.filter((item) => item.severity === 'cost_access_barrier').length,
  };
  const conflicts = assessments.filter((item) => item.severity !== 'fits');
  const shared = conflicts.filter((item) => item.includeInDoctorNote);
  const privateItems = conflicts.filter((item) => !item.includeInDoctorNote);
  const privateContext = [
    ...privateItems.map((item) => item.itemName),
    ...(constraints.shiftHours.enabled && !constraints.includeShiftHoursInNote
      ? [tl ? 'oras ng shift' : 'shift hours'] : []),
    ...(constraints.weeklyBudgetRange !== 'prefer_not_to_share' && !constraints.includeBudgetRangeInNote
      ? [tl ? 'weekly budget' : 'weekly budget'] : []),
  ];

  // A draft is valid only for the exact consent, tone and input state that produced it.
  const draftKey = JSON.stringify([carePlan.id, carePlan.patientLabel, cardTone, assessments, constraints]);
  function draftFor(items: ConflictAssessment[], tone: Locale) {
    const text = generateOfflineDoctorCard({
      patientLabel: carePlan.patientLabel,
      tone,
      assessments: items,
      constraints,
    });
    // All conflicts withheld is not the same as a plan with no conflicts.
    if (items.some((item) => item.severity !== 'fits') &&
        !items.some((item) => item.severity !== 'fits' && item.includeInDoctorNote)) {
      const lines = text.split('\n');
      lines[0] = tone === 'tl'
        ? 'Hi Doc! Nabasa ko po ang care plan ko.'
        : 'Hi Doc! I have reviewed my care plan.';
      return lines.join('\n');
    }
    return text;
  }
  const generated = draftFor(assessments, cardTone);
  const message = edited?.key === draftKey ? edited.text : generated;
  const redFlags = detectRedFlags([constraints.optionalNote, message].join(' '));
  const matchedTerms = Array.from(new Set([...carePlan.redFlagMatchedTerms, ...redFlags.redFlagMatchedTerms]));
  const blocked = carePlan.redFlagDetected || redFlags.redFlagDetected || !message.trim();
  const messageFeedback = feedback?.key === draftKey ? feedback.text : '';

  function clearEdit(next: ConflictAssessment[], tone: Locale) {
    setEdited(null);
    setFeedback(null);
    onDoctorCardTextChange?.(draftFor(next, tone));
  }

  function toggle(id: string) {
    const next = assessments.map((item) =>
      item.id === id && item.severity !== 'fits'
        ? { ...item, includeInDoctorNote: !item.includeInDoctorNote }
        : item
    );
    clearEdit(next, cardTone);
    onChangeAssessments(next);
  }

  function changeTone(tone: Locale) {
    if (tone === cardTone) return;
    clearEdit(assessments, tone);
    onCardToneChange(tone);
  }

  async function copyMessage() {
    if (blocked) return;
    try {
      await navigator.clipboard.writeText(message);
      setFeedback({ key: draftKey, text: dictionary.step3.copiedFeedback });
    } catch {
      // Secure clipboard APIs can be unavailable; let the patient copy the selected text.
      messageRef.current?.focus();
      messageRef.current?.select();
      setFeedback({
        key: draftKey,
        text: tl ? 'Pili na ang message. Pindutin ang Copy sa device mo.' : 'Message selected. Use your device’s Copy command.',
      });
    }
  }

  function sendMessage() {
    if (blocked) return;
    const brief = buildDoctorBrief({
      patientLabel: carePlan.patientLabel,
      cardTone,
      patientMessageText: message,
      assessments,
      constraints,
    });
    onDoctorCardTextChange?.(message);
    onSendToDoctor(brief);
    setFeedback({ key: draftKey, text: dictionary.step3.sentToDoctorFeedback });
  }

  return (
    <section className="min-w-0 space-y-3 text-foreground">
      <header className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {tl ? 'Ano ang akma sa routine mo?' : 'What fits your routine?'}
        </h1>
        <p className="text-xs leading-relaxed text-kayako-muted sm:text-sm">
          {carePlan.patientLabel} · {assessments.length} {tl
            ? 'instructions na nasuri. Praktikal na balakid lamang.'
            : 'instructions reviewed. Checks practical barriers only.'}
        </p>
      </header>
      <p className="rounded-[10px] border border-kayako-teal-border bg-kayako-teal-soft p-2.5 text-xs font-semibold leading-relaxed text-kayako-primary">
        {dictionary.app.clinicalSafetyNotice}
      </p>
      {matchedTerms.length > 0 && <RedFlagBanner matchedTerms={matchedTerms} dictionary={dictionary} />}
      {carePlan.redFlagDetected && matchedTerms.length === 0 && (
        <p role="alert" className="rounded-xl border border-kayako-red-flag bg-red-50 p-3 text-sm text-red-800">
          {dictionary.redFlag.description} {dictionary.redFlag.emergencyCta}
        </p>
      )}
      {clinicianReplySlot}

      <div className="flex flex-wrap gap-1.5" aria-label={tl ? 'Buod ng resulta' : 'Results summary'}>
        <StatusPill severity="fits">{counts.fits} {tl ? 'Akma' : 'Fits'}</StatusPill>
        <StatusPill severity="schedule_clash">{counts.schedule_clash} {dictionary.step3.summaryScheduleClash}</StatusPill>
        <StatusPill severity="cost_access_barrier">{counts.cost_access_barrier} {tl ? 'Gastos/Access' : 'Cost/Access'}</StatusPill>
      </div>
      {assessments.length === 0 ? (
        <p className="rounded-kayako-card border border-kayako-border bg-white p-3 text-sm text-kayako-muted">
          {tl ? 'Wala pang nasuring instructions. Balikan ang care plan.' : 'No instructions have been assessed yet. Return to your care plan.'}
        </p>
      ) : (
        <>
          {conflicts.length === 0 && (
            <p className="text-xs leading-relaxed text-kayako-muted">{dictionary.step3.noConflictsMessage}</p>
          )}
          {assessments.map((assessment) => (
            <ConflictCard key={assessment.id} assessment={assessment} locale={locale} dictionary={dictionary}
              onToggle={() => toggle(assessment.id)} />
          ))}
          <section className="space-y-3 rounded-kayako-card border-2 border-kayako-primary bg-white p-3" aria-labelledby={`${messageId}-heading`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={`${messageId}-heading`} className="text-sm font-bold">{dictionary.step3.doctorCardHeading}</h2>
              <div className="inline-flex rounded-full border border-kayako-teal-border bg-kayako-teal-soft p-0.5" role="group" aria-label={tl ? 'Wika ng mensahe' : 'Message language'}>
                {(['tl', 'en'] as const).map((tone) => (
                  <button type="button" key={tone} aria-pressed={cardTone === tone} onClick={() => changeTone(tone)}
                    className={`min-h-9 rounded-full px-2 text-xs font-semibold ${cardTone === tone ? 'bg-kayako-primary text-white' : 'text-kayako-primary'}`}>
                    {tone === 'tl' ? dictionary.step3.toneTaglish : dictionary.step3.toneEnglish}
                  </button>
                ))}
              </div>
            </div>
            <p aria-live="polite" className="w-fit rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold leading-relaxed text-slate-700">
              {tl ? 'Ibabahagi' : 'Sharing'} {shared.length} · {dictionary.step3.privacyKeptPrivateLabel}: {privateContext.length > 0 ? privateContext.join(', ') : (tl ? 'Wala' : 'None')}
            </p>
            <label className="sr-only" htmlFor={messageId}>{tl ? 'I-edit ang mensahe kay Doc' : 'Edit doctor message'}</label>
            <textarea
              ref={messageRef}
              id={messageId}
              value={message}
              onChange={(event) => {
                const text = event.target.value;
                setEdited({ key: draftKey, text });
                setFeedback(null);
                onDoctorCardTextChange?.(text);
              }}
              rows={Math.max(5, Math.min(12, message.split('\n').length * 2))}
              className="w-full resize-y rounded-lg border border-kayako-border bg-background p-2.5 text-sm leading-relaxed text-slate-800"
            />
            <p className="text-xs leading-relaxed text-kayako-muted">
              {tl ? 'Suriin ang message bago ibahagi. Magre-reset ang edits kapag binago ang sharing o wika.' : 'Review your message before sharing. Changing sharing choices or language refreshes the draft.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={blocked} onClick={copyMessage}
                className={`${actionClass} bg-white text-kayako-primary hover:bg-kayako-teal-soft`}>
                {tl ? 'I-copy ang Message' : 'Copy Message'}
              </button>
              <button type="button" disabled={blocked} onClick={sendMessage}
                className={`${actionClass} bg-kayako-primary text-white hover:bg-kayako-primary-hover`}>
                {tl ? 'Ipadala sa Doctor View' : 'Send to Doctor View'}
              </button>
            </div>
            <p role="status" className="text-xs font-medium text-kayako-primary empty:hidden">{messageFeedback}</p>
          </section>
        </>
      )}
      <footer className="flex items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="min-h-11 text-sm font-semibold text-kayako-muted hover:text-kayako-primary">
          ← {tl ? 'I-edit ang Daily Life' : 'Edit Daily Life'}
        </button>
        <button type="button" onClick={onReset} className="min-h-11 px-1 text-sm font-medium text-kayako-muted hover:text-kayako-primary">
          {tl ? 'I-reset' : 'Reset'}
        </button>
      </footer>
    </section>
  );
}
