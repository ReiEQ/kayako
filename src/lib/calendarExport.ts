import type { ClinicianReply, Locale } from '../types/kayako';

export type ConfirmedCalendarEvent = NonNullable<
  ClinicianReply['suggestedCalendarEvent']
>;

const MANILA_TIMEZONE = 'Asia/Manila';
const DEFAULT_DURATION_MINUTES = 60;

const SAFETY_FOOTER =
  'Doctor-confirmed follow-up or lab window via KayaKo — never auto-scheduled medication doses. Confirm with your clinic before changing any treatment.';

interface ParsedDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

interface ParsedTime {
  hour: number; // 0-23
  minute: number; // 0-59
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function parseDateIso(dateIso: string): ParsedDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function parseTime24(time24?: string): ParsedTime | null {
  if (!time24) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(time24.trim());
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}

function formatCompactDate(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

function formatCompactLocalDateTime(date: Date): string {
  return `${formatCompactDate(date)}T${pad2(date.getHours())}${pad2(date.getMinutes())}00`;
}

function formatUtcTimestamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

function format12HourTime(parsedTime: ParsedTime): string {
  const period = parsedTime.hour >= 12 ? 'PM' : 'AM';
  const hour12 = parsedTime.hour % 12 === 0 ? 12 : parsedTime.hour % 12;
  return `${hour12}:${pad2(parsedTime.minute)} ${period}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function slugifyFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'followup';
}

function buildEventDetails(event: ConfirmedCalendarEvent): string {
  const trimmedNote = event.locationOrNote?.trim();
  return trimmedNote ? `${trimmedNote}\n\n${SAFETY_FOOTER}` : SAFETY_FOOTER;
}

/**
 * Formats a doctor-confirmed calendar event date (and optional time) using local
 * calendar components so YYYY-MM-DD strings never drift across timezones.
 */
export function formatCalendarEventSummary(
  event: ConfirmedCalendarEvent,
  locale: Locale
): string {
  const parsedDate = parseDateIso(event.dateIso);
  if (!parsedDate) {
    return event.time24 ? `${event.dateIso} • ${event.time24}` : event.dateIso;
  }

  const localDate = new Date(
    parsedDate.year,
    parsedDate.month - 1,
    parsedDate.day
  );
  const dateLabel = new Intl.DateTimeFormat(
    locale === 'tl' ? 'en-PH' : 'en-US',
    {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }
  ).format(localDate);

  const parsedTime = parseTime24(event.time24);
  if (!parsedTime) {
    return locale === 'tl' ? `${dateLabel} • Buong araw` : `${dateLabel} • All day`;
  }

  const duration =
    event.durationMinutes && event.durationMinutes > 0
      ? Math.round(event.durationMinutes)
      : DEFAULT_DURATION_MINUTES;

  return `${dateLabel} • ${format12HourTime(parsedTime)} (${duration} min)`;
}

/**
 * Builds a Google Calendar quick-add URL for a doctor-confirmed follow-up or lab event.
 */
export function buildGoogleCalendarUrl(event: ConfirmedCalendarEvent): string {
  const parsedDate = parseDateIso(event.dateIso);
  const parsedTime = parseTime24(event.time24);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title.trim(),
    details: buildEventDetails(event),
  });

  if (parsedDate) {
    if (parsedTime) {
      const start = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day,
        parsedTime.hour,
        parsedTime.minute
      );
      const duration =
        event.durationMinutes && event.durationMinutes > 0
          ? event.durationMinutes
          : DEFAULT_DURATION_MINUTES;
      const end = new Date(start.getTime() + duration * 60_000);
      params.set(
        'dates',
        `${formatCompactLocalDateTime(start)}/${formatCompactLocalDateTime(end)}`
      );
      params.set('ctz', MANILA_TIMEZONE);
    } else {
      const start = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day
      );
      const end = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day + 1
      );
      params.set(
        'dates',
        `${formatCompactDate(start)}/${formatCompactDate(end)}`
      );
    }
  }

  const trimmedLocation = event.locationOrNote?.trim();
  if (trimmedLocation) {
    params.set('location', trimmedLocation);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates an RFC 5545 compliant .ics calendar file payload for Apple Calendar,
 * Outlook, and Android/Google Calendar imports.
 */
export function buildIcsContent(event: ConfirmedCalendarEvent): string {
  const parsedDate = parseDateIso(event.dateIso);
  const parsedTime = parseTime24(event.time24);
  const now = new Date();
  const dtStamp = formatUtcTimestamp(now);
  const uidSlug = slugifyFileName(event.title);
  const uid = `kayako-${uidSlug}-${event.dateIso.replace(/[^0-9]/g, '') || 'event'}@kayako.local`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KayaKo//E-Konsulta Medical Clinic//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
  ];

  if (parsedDate) {
    if (parsedTime) {
      const start = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day,
        parsedTime.hour,
        parsedTime.minute
      );
      const duration =
        event.durationMinutes && event.durationMinutes > 0
          ? event.durationMinutes
          : DEFAULT_DURATION_MINUTES;
      const end = new Date(start.getTime() + duration * 60_000);
      lines.push(`DTSTART;TZID=${MANILA_TIMEZONE}:${formatCompactLocalDateTime(start)}`);
      lines.push(`DTEND;TZID=${MANILA_TIMEZONE}:${formatCompactLocalDateTime(end)}`);
    } else {
      const start = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day
      );
      const end = new Date(
        parsedDate.year,
        parsedDate.month - 1,
        parsedDate.day + 1
      );
      lines.push(`DTSTART;VALUE=DATE:${formatCompactDate(start)}`);
      lines.push(`DTEND;VALUE=DATE:${formatCompactDate(end)}`);
    }
  }

  lines.push(`SUMMARY:${escapeIcsText(event.title.trim())}`);
  lines.push(`DESCRIPTION:${escapeIcsText(buildEventDetails(event))}`);

  const trimmedLocation = event.locationOrNote?.trim();
  if (trimmedLocation) {
    lines.push(`LOCATION:${escapeIcsText(trimmedLocation)}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Triggers a client-side .ics download in the browser. Safe to call in Next.js
 * because it exits early when window/document are unavailable (SSR).
 */
export function downloadIcsFile(event: ConfirmedCalendarEvent): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const icsContent = buildIcsContent(event);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `kayako-${slugifyFileName(event.title)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
