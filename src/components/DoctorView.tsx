'use client';

import { useState, type FormEvent } from 'react';
import { CLINICIAN_ACTION_CHIPS } from '@/data/personas';
import type { KayaKoDictionary } from '@/i18n';
import type {
  ClinicianActionChipId,
  ClinicianReply,
  DoctorBrief,
  Locale,
} from '@/types/kayako';

export interface DoctorViewProps {
  locale: Locale;
  dictionary: KayaKoDictionary;
  sentBrief: DoctorBrief | null;
  onSendReply: (reply: ClinicianReply) => void;
  onBackToPatient: () => void;
}

const cardClass = 'min-w-0 space-y-2 rounded-kayako-card border border-kayako-border bg-white p-3';
const pillClass = 'inline-flex max-w-full items-center break-words rounded-full border px-2.5 py-1.5 text-xs font-semibold leading-snug';
const fieldClass = 'min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-foreground';

const shortChipLabels: Record<ClinicianActionChipId, [string, string]> = {
  discuss_simplified_dosing: ['Simplified dosing', 'Mas simpleng schedule'],
  prioritize_urgent_lab: ['Prioritize urgent lab', 'Unahin ang urgent lab'],
  offer_generic_option: ['Generic equivalent', 'Generic na katumbas'],
  suggest_public_philhealth_lab: ['RHU / PhilHealth lab', 'RHU / PhilHealth lab'],
  clarify_tingi_refill_plan: ['Plan refills / tingi', 'Plano sa refill / tingi'],
  review_storage_safe_option: ['Review safe storage', 'Suriin ang storage'],
  schedule_quick_followup: ['Quick follow-up', 'Maikling follow-up'],
};

function ReplyBuilder({
  locale,
  dictionary,
  onSendReply,
}: Pick<DoctorViewProps, 'locale' | 'dictionary' | 'onSendReply'>) {
  const tl = locale === 'tl';
  const copy = dictionary.doctorView;
  const [selected, setSelected] = useState<ClinicianActionChipId[]>([]);
  const [note, setNote] = useState('');
  const [attachEvent, setAttachEvent] = useState(false);
  const [eventKind, setEventKind] = useState<'followup' | 'lab'>('followup');
  const [dateIso, setDateIso] = useState('');
  const [time24, setTime24] = useState('');
  const [duration, setDuration] = useState('');
  const [location, setLocation] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [sent, setSent] = useState(false);

  // Calendar events are always explicitly confirmed and limited to these two types.
  const eventTitle = eventKind === 'lab' ? 'Lab appointment' : 'Clinic follow-up';
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(dateIso) &&
    !Number.isNaN(Date.parse(dateIso)) &&
    new Date(dateIso).toISOString().slice(0, 10) === dateIso;
  const timeValid = !time24 || /^([01]\d|2[0-3]):[0-5]\d$/.test(time24);
  const durationValid = !duration || (Boolean(time24) && Number.isInteger(Number(duration)) &&
    Number(duration) >= 1 && Number(duration) <= 1440);
  const eventValid = dateValid && timeValid && durationValid && confirmed;
  const canSend = !sent && (!attachEvent || eventValid) &&
    (selected.length > 0 || Boolean(note.trim()) || (attachEvent && eventValid));

  function toggleChip(id: ClinicianActionChipId) {
    setSelected((previous) => previous.includes(id)
      ? previous.filter((chip) => chip !== id)
      : [...previous, id]);
    setSent(false);
  }

  function eventChanged() {
    setConfirmed(false);
    setSent(false);
  }

  function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;

    const reply: ClinicianReply = {
      repliedAtIso: new Date().toISOString(),
      selectedActionChips: [...selected],
      doctorNote: note.trim(),
      ...(attachEvent ? {
        suggestedCalendarEvent: {
          title: eventTitle,
          dateIso,
          ...(time24 ? { time24 } : {}),
          ...(time24 && duration ? { durationMinutes: Number(duration) } : {}),
          ...(location.trim() ? { locationOrNote: location.trim() } : {}),
        },
      } : {}),
    };

    onSendReply(reply);
    setSent(true);
  }

  return (
    <form onSubmit={sendReply} className="space-y-3 rounded-kayako-card border-2 border-kayako-primary bg-white p-3">
      <h2 className="text-sm font-bold">{copy.replyBuilderHeading}</h2>
      <p className="text-xs leading-relaxed text-kayako-muted">{copy.replyChipsHelper}</p>
      <div role="group" aria-label={copy.replyBuilderHeading} className="flex flex-wrap gap-1.5">
        {CLINICIAN_ACTION_CHIPS.map((chip) => {
          const active = selected.includes(chip.id);
          const fullLabel = tl ? chip.labelTl : chip.labelEn;
          return (
            <button key={chip.id} type="button" aria-pressed={active} aria-label={fullLabel}
              title={fullLabel} onClick={() => toggleChip(chip.id)}
              className={`${pillClass} min-h-11 text-left transition-colors ${active
                ? 'border-kayako-primary bg-kayako-primary text-white'
                : 'border-slate-300 bg-background text-slate-700 hover:bg-kayako-teal-soft'}`}>
              {active && <span aria-hidden="true" className="mr-1">✓</span>}
              {shortChipLabels[chip.id][tl ? 1 : 0]}
            </button>
          );
        })}
      </div>
      {selected.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-kayako-muted">
          {CLINICIAN_ACTION_CHIPS.filter((chip) => selected.includes(chip.id)).map((chip) => (
            <li key={chip.id}>{tl ? chip.labelTl : chip.labelEn}</li>
          ))}
        </ul>
      )}
      <label className="block space-y-1">
        <span className="text-xs font-semibold">{dictionary.clinicianReply.doctorNoteLabel}</span>
        <textarea value={note} rows={3} placeholder={copy.replyNotePlaceholder}
          onChange={(event) => { setNote(event.target.value); setSent(false); }}
          className="w-full resize-y rounded-lg border border-kayako-border bg-background p-2.5 text-sm leading-relaxed" />
      </label>

      <fieldset className="space-y-2 rounded-[10px] border border-slate-300 bg-background p-2.5">
        <legend className="sr-only">{tl ? 'Kumpirmadong appointment' : 'Confirmed appointment'}</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-kayako-primary">
          <input type="checkbox" checked={attachEvent} className="size-4 shrink-0 accent-kayako-primary"
            onChange={(event) => { setAttachEvent(event.target.checked); eventChanged(); }} />
          {tl ? 'Ilakip ang kumpirmadong follow-up / lab date (optional)' : 'Attach Confirmed Follow-Up / Lab Date (Optional)'}
        </label>
        {attachEvent && (
          <div className="space-y-3">
            <label className="block space-y-1 text-xs font-semibold">
              {tl ? 'Uri ng appointment' : 'Event type'}
              <select value={eventKind} className={fieldClass}
                onChange={(event) => { setEventKind(event.target.value === 'lab' ? 'lab' : 'followup'); eventChanged(); }}>
                <option value="followup">{tl ? 'Clinic follow-up' : 'Clinic follow-up'}</option>
                <option value="lab">{tl ? 'Lab appointment' : 'Lab appointment'}</option>
              </select>
            </label>
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block min-w-0 space-y-1 text-xs font-semibold">
                {tl ? 'Petsa' : 'Date'}
                <input type="date" required value={dateIso} className={fieldClass}
                  onChange={(event) => { setDateIso(event.target.value); eventChanged(); }} />
              </label>
              <label className="block min-w-0 space-y-1 text-xs font-semibold">
                {tl ? 'Oras (optional, PHT)' : 'Time (optional, PHT)'}
                <input type="time" value={time24} className={fieldClass}
                  onChange={(event) => {
                    setTime24(event.target.value);
                    if (!event.target.value) setDuration('');
                    eventChanged();
                  }} />
              </label>
            </div>
            {time24 && (
              <label className="block space-y-1 text-xs font-semibold">
                {tl ? 'Tagal sa minuto (optional)' : 'Duration in minutes (optional)'}
                <input type="number" min={1} max={1440} step={1} value={duration} placeholder="60"
                  className={fieldClass} onChange={(event) => { setDuration(event.target.value); eventChanged(); }} />
              </label>
            )}
            <label className="block space-y-1 text-xs font-semibold">
              {tl ? 'Lugar / note (optional)' : 'Location / note (optional)'}
              <input value={location} className={fieldClass}
                onChange={(event) => { setLocation(event.target.value); eventChanged(); }} />
            </label>
            <label className="flex min-h-11 items-start gap-2 text-xs font-medium leading-relaxed">
              <input type="checkbox" checked={confirmed} className="mt-0.5 size-4 shrink-0 accent-kayako-primary"
                onChange={(event) => { setConfirmed(event.target.checked); setSent(false); }} />
              {tl ? 'Kinukumpirma ko ang appointment na ito. Hindi ito schedule ng gamot.' : 'I confirm this appointment. It is not a medication schedule.'}
            </label>
          </div>
        )}
      </fieldset>
      <button type="submit" disabled={!canSend}
        className="min-h-11 w-full rounded-[10px] bg-kayako-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-kayako-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
        {copy.sendReplyButton}
      </button>
      {attachEvent && !eventValid && !sent && (
        <p className="text-xs leading-relaxed text-kayako-muted" role="status">
          {tl ? 'Pumili ng valid na petsa, suriin ang oras at tagal kung inilagay, at i-check ang confirmation box para maipadala.'
            : 'Select a valid date, check any optional time and duration, and tick the confirmation box above to send.'}
        </p>
      )}
      {sent && <p role="status" className="text-xs font-semibold text-kayako-primary">{copy.replySentFeedback}</p>}
    </form>
  );
}

export default function DoctorView({
  locale,
  dictionary,
  sentBrief,
  onSendReply,
  onBackToPatient,
}: DoctorViewProps) {
  const tl = locale === 'tl';
  const copy = dictionary.doctorView;
  const backLabel = tl ? '← Bumalik sa Patient View' : '← Go to Patient View';

  if (!sentBrief) {
    return (
      <section className="space-y-2 rounded-kayako-card border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
        <h1 className="text-base font-bold">{copy.emptyStateTitle}</h1>
        <p className="text-sm leading-relaxed text-kayako-muted">{copy.emptyStateBody}</p>
        <button type="button" onClick={onBackToPatient}
          className="min-h-11 rounded-[10px] border border-kayako-primary px-4 py-2 text-sm font-semibold text-kayako-primary hover:bg-kayako-teal-soft">
          {backLabel}
        </button>
      </section>
    );
  }

  // Read only the approved brief, never the patient's original constraints or private assessments.
  const shared = sentBrief.sharedConflicts.filter((item) => item.includeInDoctorNote && item.severity !== 'fits');
  const levers = [...new Set(shared.flatMap((item) => {
    const label = locale === 'tl' ? item.doctorLeverTl ?? item.doctorLeverEn : item.doctorLeverEn ?? item.doctorLeverTl;
    return (label ?? '').split(' • ').map((part) => part.trim()).filter(Boolean);
  }))];
  // The stored levers are already filtered by the engine; use the localized equivalent
  // above when available, and do not display any from a malformed brief with private entries.
  const approvedLevers = levers.length || shared.length !== sentBrief.sharedConflicts.length || shared.length === 0
    ? levers : sentBrief.surfacedDoctorLevers;

  return (
    <section className="min-w-0 space-y-3 text-foreground">
      <header className="space-y-1">
        <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
          {tl ? `Mga Tanong ni ${sentBrief.patientLabel}` : `${sentBrief.patientLabel}’s Questions`}
        </h1>
        <p className="text-xs leading-relaxed text-kayako-muted">{copy.heading} · {shared.length} {tl ? 'ibinahaging balakid' : shared.length === 1 ? 'shared barrier' : 'shared barriers'}</p>
      </header>
      <div className="space-y-1 rounded-[10px] border border-kayako-teal-border bg-kayako-teal-soft p-2.5 text-kayako-primary">
        <h2 className="text-xs font-bold">{copy.patientApprovedBanner}</h2>
        <p className="text-xs leading-relaxed">{tl ? 'Mga balakid na piniling ibahagi lamang ang makikita rito.' : 'Only patient-approved barriers and context are shown here.'}</p>
      </div>
      <section className={cardClass} aria-label={copy.sharedContextHeading}>
        <h2 className="break-words text-sm font-bold">{sentBrief.patientLabel}</h2>
        <div className="flex flex-wrap gap-1.5">
          {sentBrief.sharedShiftHours && (
            <span className={`${pillClass} border-kayako-border bg-slate-100 text-slate-700`}>
              {copy.shiftLabel}: {sentBrief.sharedShiftHours}
            </span>
          )}
          <span className={`${pillClass} border-slate-300 bg-background text-kayako-muted`}>
            {copy.budgetLabel}: {sentBrief.sharedBudgetRangeLabel ?? (tl ? 'Hindi ibinahagi' : 'Not shared')}
          </span>
        </div>
      </section>
      <section className={cardClass}>
        <h2 className="text-xs font-bold text-slate-700">{copy.surfacedLeversHeading}</h2>
        {approvedLevers.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {approvedLevers.map((lever) => (
              <li key={lever} className={`${pillClass} border-kayako-schedule-border bg-kayako-schedule-soft text-kayako-schedule`}>{lever}</li>
            ))}
          </ul>
        ) : <p className="text-xs text-kayako-muted">{tl ? 'Walang ibinahaging opsyon.' : 'No levers surfaced.'}</p>}
      </section>
      <section className="space-y-2" aria-label={copy.itemsTableHeading}>
        <h2 className="sr-only">{copy.itemsTableHeading}</h2>
        {shared.map((item) => {
          const schedule = item.severity === 'schedule_clash';
          // Patient questions retain the language the patient chose when sharing.
          const question = sentBrief.cardTone === 'tl' ? item.draftQuestionTl : item.draftQuestionEn;
          const barrier = tl ? item.reasonTl : item.reasonEn;
          return (
            <article key={item.id} className={cardClass}>
              <h3 className={`break-words text-xs font-bold ${schedule ? 'text-kayako-schedule' : 'text-kayako-cost'}`}>
                {item.itemName} · {schedule ? dictionary.step3.summaryScheduleClash : dictionary.step3.summaryCostBarrier}
              </h3>
              {question && <p className="break-words text-sm font-semibold leading-snug text-kayako-primary">“{question}”</p>}
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-kayako-muted"><strong>{copy.colInstruction}:</strong> {item.originalInstruction}</p>
              <p className="break-words text-xs leading-relaxed text-kayako-muted"><strong>{copy.colBarrier}:</strong> {barrier}</p>
            </article>
          );
        })}
        {shared.length === 0 && <p className={`${cardClass} text-xs text-kayako-muted`}>{tl ? 'Walang balakid na ibinahagi ng pasyente.' : 'The patient has not shared any barriers.'}</p>}
      </section>
      <details key={sentBrief.briefId + sentBrief.sentAtIso}
        open={sentBrief.hasAdditionalPatientMessage !== false}
        className="rounded-[10px] border border-slate-300 bg-background p-3">
        <summary className="min-h-11 cursor-pointer text-sm font-bold leading-relaxed text-kayako-primary">
          {tl ? 'Tingnan ang buong mensahe ng pasyente' : 'View full patient message'} · {sentBrief.cardTone === 'tl' ? dictionary.step3.toneTaglish : dictionary.step3.toneEnglish}
          {sentBrief.hasAdditionalPatientMessage === true && (
            <span className="block text-xs font-medium text-slate-700">
              {tl ? 'May sariling note o edits ang pasyente.' : 'Includes a patient note or manual edits.'}
            </span>
          )}
        </summary>
        <blockquote className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{sentBrief.patientMessageText}</blockquote>
      </details>
      <ReplyBuilder key={`${sentBrief.briefId}:${sentBrief.sentAtIso}`} locale={locale} dictionary={dictionary} onSendReply={onSendReply} />
      <button type="button" onClick={onBackToPatient} className="min-h-11 text-sm font-semibold text-kayako-muted hover:text-kayako-primary">{backLabel}</button>
    </section>
  );
}
