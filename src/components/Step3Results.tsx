'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { detectRedFlags } from '@/data/redFlags';
import type { KayaKoDictionary } from '@/i18n';
import type { DraftDoctorCardResponse } from '@/lib/gemini';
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
            aria-label={`${dictionary.step3.includeInDoctorNote}: ${assessment.itemName}${assessment.source === 'ai_consideration' ? ' (AI)' : ''}`}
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
  const [polished, setPolished] = useState<{ key: string; en: string; tl: string } | null>(null);
  const [restoreKey, setRestoreKey] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const requestRef = useRef<{ key: string; controller: AbortController } | null>(null);

  const ruleAssessments = assessments.filter((item) => item.source !== 'ai_consideration');
  const aiAssessments = assessments.filter((item) => item.source === 'ai_consideration');
  const counts = {
    fits: ruleAssessments.filter((item) => item.severity === 'fits').length,
    schedule_clash: ruleAssessments.filter((item) => item.severity === 'schedule_clash').length,
    cost_access_barrier: ruleAssessments.filter((item) => item.severity === 'cost_access_barrier').length,
  };
  const conflicts = assessments.filter((item) => item.severity !== 'fits');
  const shared = conflicts.filter((item) => item.includeInDoctorNote);
  const privateItems = conflicts.filter((item) => !item.includeInDoctorNote);
  const privateContext = [
    ...privateItems.map((item) => item.itemName + (item.source === 'ai_consideration' ? ' (AI)' : '')),
    ...(constraints.shiftHours.enabled && !constraints.includeShiftHoursInNote
      ? [tl ? 'oras ng shift' : 'shift hours'] : []),
    ...(constraints.weeklyBudgetRange !== 'prefer_not_to_share' && !constraints.includeBudgetRangeInNote
      ? [tl ? 'weekly budget' : 'weekly budget'] : []),
  ];

  // A draft is valid only for the exact consent, tone and input state that produced it.
  function consentKey(items: ConflictAssessment[]) {
    return JSON.stringify([carePlan.id, carePlan.patientLabel, carePlan.items, items, constraints]);
  }
  const inputKey = consentKey(assessments);
  const draftKey = JSON.stringify([inputKey, cardTone]);
  const isPolishing = pendingKey === draftKey;

  // Cancel synchronously when this screen unmounts or the input snapshot changes.
  useLayoutEffect(() => {
    return () => {
      const request = requestRef.current;
      if (request?.key === draftKey) {
        requestRef.current = null;
        request.controller.abort();
      }
    };
  }, [draftKey]);

  function cancelPolish() {
    const request = requestRef.current;
    requestRef.current = null;
    request?.controller.abort();
    setPendingKey(null);
  }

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
  const isRefined = polished?.key === inputKey;
  const generatedDraft = isRefined ? polished[cardTone] : generated;
  const message = edited?.key === draftKey ? edited.text : generatedDraft;
  const isManuallyEdited = message !== generatedDraft;
  const confirmingRestore = isManuallyEdited && restoreKey === draftKey;
  const redFlags = detectRedFlags([constraints.optionalNote, message].join(' '));
  const matchedTerms = Array.from(new Set([...carePlan.redFlagMatchedTerms, ...redFlags.redFlagMatchedTerms]));
  const blocked = carePlan.redFlagDetected || redFlags.redFlagDetected || !message.trim();
  const messageFeedback = feedback?.key === draftKey ? feedback.text : '';
  const cannotRefine = blocked || isPolishing || isRefined || isManuallyEdited || shared.length === 0;
  // Before any AI success there is no AI-refined draft to restore.
  const restoreLabel = isRefined
    ? (tl ? 'Ibalik ang AI-refined draft' : 'Restore AI-refined draft')
    : (tl ? 'Ibalik ang orihinal na draft' : 'Restore original draft');

  function restoreDraft() {
    if (!confirmingRestore) return;
    cancelPolish();
    setEdited(null);
    setRestoreKey(null);
    setFeedback(null);
    onDoctorCardTextChange?.(generatedDraft);
  }

  function clearEdit(next: ConflictAssessment[], tone: Locale) {
    cancelPolish();
    setEdited(null);
    setRestoreKey(null);
    setPolished(null);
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
    cancelPolish();
    setEdited(null);
    setRestoreKey(null);
    setFeedback(null);
    onDoctorCardTextChange?.(polished?.key === inputKey ? polished[tone] : draftFor(assessments, tone));
    onCardToneChange(tone);
  }

  async function polishWithAi() {
    // Guard the handler too: repeated clicks before React renders must not
    // create another request or overwrite a patient's edited message.
    if (cannotRefine || requestRef.current?.key === draftKey) return;
    cancelPolish();
    const controller = new AbortController();
    const request = { key: draftKey, controller };
    requestRef.current = request;
    setPendingKey(draftKey);
    setFeedback(null);

    // Reuse the same privacy filter as the final Doctor Brief. Never send the raw plan,
    // unchecked conflicts, raw constraints, or the edited message to Gemini.
    const brief = buildDoctorBrief({
      patientLabel: carePlan.patientLabel, cardTone,
      patientMessageText: '', assessments, constraints,
    });
    const sharedConflicts = brief.sharedConflicts.filter(c => c.includeInDoctorNote === true);
    const allowedIds = new Set(sharedConflicts.map(c => c.carePlanItemId));
    const carePlanItems = carePlan.items.filter(item => allowedIds.has(item.id)).map(item => ({
      id: item.id, category: item.category, name: item.name,
      originalInstruction: item.originalInstruction,
    }));
    const fallbackMessage = tl
      ? 'Hindi available ang AI ngayon. Maaari mo pa ring i-edit at ibahagi ang kasalukuyang draft.'
      : 'AI is unavailable right now. You can still edit and share your current draft.';
    const invalidMessage = tl
      ? 'Hindi ma-verify nang ligtas ang AI wording. Hindi binago ang kasalukuyang draft.'
      : 'AI wording could not be safely verified. Your current draft is unchanged.';
    const timeoutMessage = tl
      ? 'Masyadong matagal ang AI. Maaari mo pa ring i-edit at ibahagi ang kasalukuyang draft.'
      : 'AI took too long. You can still edit and share your current draft.';
    const rateLimitMessage = tl
      ? 'Maraming gumagamit ng AI ngayon. Maaari mo pa ring gamitin ang kasalukuyang draft.'
      : 'AI is busy right now. You can still use your current draft.';
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch('/api/draft-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          locale: cardTone,
          patientLabel: carePlan.patientLabel,
          carePlanItems,
          sharedConflicts: sharedConflicts.map(c => ({
            id: c.id, carePlanItemId: c.carePlanItemId, itemName: c.itemName,
            originalInstruction: c.originalInstruction, severity: c.severity, source: c.source,
            matchedRuleIds: c.matchedRuleIds,
            reasonEn: c.reasonEn, reasonTl: c.reasonTl, draftQuestionEn: c.draftQuestionEn,
            draftQuestionTl: c.draftQuestionTl, doctorLeverEn: c.doctorLeverEn,
            doctorLeverTl: c.doctorLeverTl, includeInDoctorNote: true,
          })),
          ...(constraints.optionalNote.trim() ? { optionalNote: constraints.optionalNote.trim() } : {}),
          ...(brief.sharedShiftHours ? { sharedShiftHours: brief.sharedShiftHours } : {}),
          ...(brief.sharedBudgetRangeLabel ? { sharedBudgetRangeLabel: brief.sharedBudgetRangeLabel } : {}),
        }),
      });
      if (!res.ok) throw new Error('Draft request failed');
      const data = await res.json() as DraftDoctorCardResponse;
      if (requestRef.current !== request) return;
      if (controller.signal.aborted) {
        setFeedback({ key: draftKey, text: timeoutMessage });
        return;
      }
      if (!data || data.usedFallback !== false || typeof data.draftTextEn !== 'string' ||
          typeof data.draftTextTl !== 'string' || !data.draftTextEn.trim() ||
          !data.draftTextTl.trim() || !Array.isArray(data.aiEdgeCases) ||
          detectRedFlags(data.draftTextEn + '\n' + data.draftTextTl).redFlagDetected) {
        setFeedback({ key: draftKey, text: data?.fallbackReason === 'timeout' ? timeoutMessage :
          data?.fallbackReason === 'rate_limited' ? rateLimitMessage :
          data?.fallbackReason === 'invalid_selection' || data?.fallbackReason === 'safety_blocked' ? invalidMessage : fallbackMessage });
        return;
      }

      // New suggestions remain private; never let the server expand patient's consent.
      const added: ConflictAssessment[] = [];
      const existingIds = new Set(assessments.map(c => c.id));
      for (const edge of data.aiEdgeCases.slice(0, 2)) {
        if (aiAssessments.length + added.length >= 2) break;
        if (!edge || edge.source !== 'ai_consideration' ||
            (edge.severity !== 'schedule_clash' && edge.severity !== 'cost_access_barrier') ||
            typeof edge.id !== 'string' || existingIds.has(edge.id) ||
            !allowedIds.has(edge.carePlanItemId) ||
            typeof edge.reasonEn !== 'string' || typeof edge.reasonTl !== 'string' ||
            typeof edge.draftQuestionEn !== 'string' || typeof edge.draftQuestionTl !== 'string') continue;
        const original = sharedConflicts.find(c => c.carePlanItemId === edge.carePlanItemId);
        if (!original || edge.originalInstruction !== original.originalInstruction || edge.itemName !== original.itemName ||
            aiAssessments.some(c => c.reasonEn === edge.reasonEn) ||
            added.some(c => c.reasonEn === edge.reasonEn)) continue;
        existingIds.add(edge.id);
        added.push({
          ...edge, originalInstruction: original.originalInstruction, itemName: original.itemName,
          source: 'ai_consideration', includeInDoctorNote: false, matchedRuleIds: [], triggeredChips: [],
        });
      }
      const next = [...assessments, ...added];
      const nextKey = consentKey(next);
      setEdited(null);
      setRestoreKey(null);
      setPolished({ key: nextKey, en: data.draftTextEn, tl: data.draftTextTl });
      if (added.length) onChangeAssessments(next);
      onDoctorCardTextChange?.(cardTone === 'en' ? data.draftTextEn : data.draftTextTl);
      setFeedback({
        key: JSON.stringify([nextKey, cardTone]),
        text: added.length
          ? (tl ? 'Naayos ang draft. Pribado muna ang mga bagong AI consideration.' : 'Draft refined. New AI considerations are private until you choose to share them.')
          : (tl ? 'Naayos ang draft gamit ang AI. Suriin ito bago ibahagi.' : 'Draft refined with AI. Review it before sharing.'),
      });
    } catch {
      if (requestRef.current === request) setFeedback({ key: draftKey, text: controller.signal.aborted ? timeoutMessage : fallbackMessage });
    } finally {
      clearTimeout(timer);
      if (requestRef.current === request) {
        requestRef.current = null;
        setPendingKey(null);
      }
    }
  }

  async function copyMessage() {
    if (blocked) return;
    cancelPolish();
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
    cancelPolish();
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
          {carePlan.patientLabel} · {ruleAssessments.length} {tl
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
          {ruleAssessments.map((assessment) => (
            <ConflictCard key={assessment.id} assessment={assessment} locale={locale} dictionary={dictionary}
              onToggle={() => toggle(assessment.id)} />
          ))}
          {aiAssessments.length > 0 && (
            <section className="space-y-2" aria-label={dictionary.step3.aiConsiderationBadge}>
              <h2 className="text-sm font-bold">{dictionary.step3.aiConsiderationBadge}</h2>
              <p className="text-xs text-kayako-muted">
                {tl ? 'Mga posibleng balakid lamang. Piliin kung nais mong ibahagi kay Doc.' : 'Possible practical barriers only. Choose whether to share each with your doctor.'}
              </p>
              {aiAssessments.map(assessment => (
                <ConflictCard key={assessment.id} assessment={assessment} locale={locale} dictionary={dictionary}
                  onToggle={() => toggle(assessment.id)} />
              ))}
            </section>
          )}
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
                cancelPolish();
                const text = event.target.value;
                setEdited(text === generatedDraft ? null : { key: draftKey, text });
                setRestoreKey(null);
                setFeedback(null);
                onDoctorCardTextChange?.(text);
              }}
              rows={Math.max(5, Math.min(12, message.split('\n').length * 2))}
              className="w-full resize-y rounded-lg border border-kayako-border bg-background p-2.5 text-sm leading-relaxed text-slate-800"
            />
            <p className="text-xs leading-relaxed text-kayako-muted">
              {tl ? 'Suriin ang message bago ibahagi. Magre-reset ang edits kapag binago ang sharing o wika.' : 'Review your message before sharing. Changing sharing choices or language refreshes the draft.'}
            </p>
            <div className="space-y-1.5">
              <button type="button" onClick={polishWithAi} disabled={cannotRefine}
                aria-busy={isPolishing}
                className={`flex w-full min-h-11 items-center justify-center gap-2 rounded-[10px] border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${
                  isRefined
                    ? 'border-kayako-teal-border bg-kayako-teal-soft text-kayako-primary'
                    : 'border-kayako-teal-border bg-kayako-teal-soft text-kayako-primary hover:bg-teal-100 disabled:opacity-50'
                }`}>
                {isRefined && <span aria-hidden="true">✓</span>}
                {isPolishing ? (tl ? 'Inaayos ang draft…' : 'Refining with AI…')
                  : isRefined ? (tl ? 'Naayos gamit ang AI' : 'Refined with AI')
                  : (tl ? 'Ayusin gamit ang AI' : 'Refine with AI')}
              </button>
              {isManuallyEdited ? (
                <>
                  <p className="text-xs leading-relaxed text-kayako-muted">
                    {tl ? 'Naka-disable ang AI refinement para maprotektahan ang manual edits mo.' : 'AI refinement is disabled to protect your manual edits.'}
                  </p>
                  {confirmingRestore ? (
                    <div className="space-y-2 rounded-lg border border-kayako-border bg-slate-50 p-3" role="group" aria-label={restoreLabel}>
                      <p className="text-sm font-semibold">{restoreLabel}?</p>
                      <p className="text-xs text-kayako-muted">
                        {tl ? 'Mawawala ang manual edits mo.' : 'Your manual changes will be discarded.'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setRestoreKey(null)}
                          className={`${actionClass} bg-white text-kayako-primary hover:bg-kayako-teal-soft`}>
                          {tl ? 'Kanselahin' : 'Cancel'}
                        </button>
                        <button type="button" onClick={restoreDraft}
                          className={`${actionClass} bg-kayako-primary text-white hover:bg-kayako-primary-hover`}>
                          {tl ? 'Ibalik ang draft' : 'Restore draft'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setRestoreKey(draftKey)}
                      className={`${actionClass} w-full bg-white text-kayako-primary hover:bg-kayako-teal-soft`}>
                      {restoreLabel}
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs leading-relaxed text-kayako-muted" aria-live="polite">
                  {isRefined
                    ? (tl ? 'Naayos na ang draft gamit ang AI. Maaari mo pa itong i-edit.' : 'Your draft has been refined. You can still edit it manually.')
                    : (tl ? 'Inaayos ng AI ang generated draft gamit ang mga aprubadong balakid. Hindi ipinapadala sa AI ang manual edits, optional note o mga tanong.' : 'AI refines the generated draft using approved barrier topics. Your manual edits, questions and optional note are not sent to Gemini.')}
                </p>
              )}
            </div>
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
        <button type="button" onClick={() => { cancelPolish(); onBack(); }} className="min-h-11 text-sm font-semibold text-kayako-muted hover:text-kayako-primary">
          ← {tl ? 'I-edit ang Daily Life' : 'Edit Daily Life'}
        </button>
        <button type="button" onClick={() => { cancelPolish(); onReset(); }} className="min-h-11 px-1 text-sm font-medium text-kayako-muted hover:text-kayako-primary">
          {tl ? 'I-reset' : 'Reset'}
        </button>
      </footer>
    </section>
  );
}
