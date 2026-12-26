'use client';

import type { ClinicianReply, Locale } from '@/types/kayako';
import type { KayaKoDictionary } from '@/i18n';
import { CLINICIAN_ACTION_CHIPS } from '@/data/personas';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatCalendarEventSummary,
} from '@/lib/calendarExport';

export interface ClinicianReplyCardProps {
  locale: Locale;
  dictionary: KayaKoDictionary;
  reply: ClinicianReply;
}

function formatRepliedAt(iso: string, locale: Locale): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === 'tl' ? 'en-PH' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function ClinicianReplyCard({
  locale,
  dictionary,
  reply,
}: ClinicianReplyCardProps) {
  const actionChipMap = new Map(
    CLINICIAN_ACTION_CHIPS.map((chip) => [chip.id, chip])
  );

  const calendarEvent =
    reply.suggestedCalendarEvent &&
    reply.suggestedCalendarEvent.title.trim().length > 0 &&
    reply.suggestedCalendarEvent.dateIso.trim().length > 0
      ? reply.suggestedCalendarEvent
      : null;

  const googleCalendarUrl = calendarEvent
    ? buildGoogleCalendarUrl(calendarEvent)
    : null;

  const formattedReplyTime = formatRepliedAt(reply.repliedAtIso, locale);
  const trimmedNote = reply.doctorNote.trim();

  return (
    <section
      aria-label={dictionary.clinicianReply.bannerTitle}
      className="rounded-2xl border-2 border-[#0F766E] bg-[#F0FDFA] p-4 sm:p-5 shadow-xs space-y-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-white"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F766E] leading-snug">
              {dictionary.clinicianReply.bannerTitle}
            </h3>
            <p className="text-xs text-[#334155] mt-0.5">
              {dictionary.clinicianReply.repliedAtLabel}: {formattedReplyTime}
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#15803D]">
          <svg
            aria-hidden="true"
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          {locale === 'tl' ? 'Kumpirmado ni Doc' : 'Doctor Verified'}
        </span>
      </div>

      {/* Selected Clinician Action Chips */}
      {reply.selectedActionChips.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0F172A]">
            {dictionary.clinicianReply.actionChipsLabel}
          </p>
          <ul className="flex flex-wrap gap-2">
            {reply.selectedActionChips.map((chipId) => {
              const meta = actionChipMap.get(chipId);
              const label = meta
                ? locale === 'tl'
                  ? meta.labelTl
                  : meta.labelEn
                : chipId;
              return (
                <li
                  key={chipId}
                  className="inline-flex items-start gap-1.5 rounded-xl border border-[#99F6E4] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] leading-snug"
                >
                  <svg
                    aria-hidden="true"
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span>{label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Doctor's Note */}
      {trimmedNote.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F172A]">
            {dictionary.clinicianReply.doctorNoteLabel}
          </p>
          <blockquote className="rounded-xl border border-[#99F6E4] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] leading-relaxed whitespace-pre-line border-l-4 border-l-[#0F766E]">
            {trimmedNote}
          </blockquote>
        </div>
      )}

      {/* Doctor-Confirmed Calendar Export */}
      {calendarEvent && googleCalendarUrl && (
        <div className="rounded-xl border border-[#99F6E4] bg-white p-3.5 space-y-3">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A] leading-snug">
                {calendarEvent.title}
              </p>
              <p className="text-xs font-medium text-[#0F766E] mt-0.5">
                {formatCalendarEventSummary(calendarEvent, locale)}
              </p>
              {calendarEvent.locationOrNote &&
                calendarEvent.locationOrNote.trim().length > 0 && (
                  <p className="text-xs text-[#475569] mt-1 leading-snug">
                    {calendarEvent.locationOrNote.trim()}
                  </p>
                )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              <span>Google Calendar</span>
            </a>

            <button
              type="button"
              onClick={() => downloadIcsFile(calendarEvent)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#0F766E] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{locale === 'tl' ? 'I-download ang .ics' : 'Download .ics'}</span>
            </button>
          </div>

          <p className="text-[11px] text-[#475569] leading-snug">
            {locale === 'tl'
              ? 'Follow-up o lab window na kinumpirma ng doktor lamang — hindi kailanman awtomatikong binabago ang dose ng gamot.'
              : 'Doctor-confirmed follow-up or lab window only — never auto-scheduled medication doses.'}
          </p>
        </div>
      )}
    </section>
  );
}
