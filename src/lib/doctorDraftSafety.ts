import type { Locale } from '../types/kayako';
import { detectRedFlags } from '../data/redFlags';

export const openings: Record<Locale, string[]> = {
  en: [
    'Hi Doc! Thank you for my care plan. I have a few practical questions so I can follow it consistently.',
    'Hi Doc! I want to follow my care plan as prescribed. Could we discuss these practical concerns?',
    'Hi Doc! I appreciate your guidance. May I ask about a few things that could make following my care plan easier?',
  ],
  tl: [
    'Hi Doc! Salamat po sa care plan. May ilang praktikal na tanong po ako para masunod ko ito nang maayos.',
    'Hi Doc! Gusto ko pong masunod ang care plan ayon sa instructions ninyo. Pwede po nating pag-usapan ang mga concern na ito?',
    'Hi Doc! Salamat po sa guidance ninyo. May ilang tanong po ako para mas maging akma ang care plan sa routine ko.',
  ],
};

export const closings: Record<Locale, string[]> = {
  en: [
    'I will not change or stop any medication or lab test without your approval. Thank you, Doc!',
    'Thank you, Doc. I will follow your instructions and wait for your approval before making any changes.',
  ],
  tl: [
    'Hindi po ako magbabago o hihinto ng gamot o lab test hangga’t wala pong go-signal ninyo. Salamat po, Doc!',
    'Salamat po, Doc. Susundin ko po ang instructions ninyo at hihintayin ang approval bago gumawa ng anumang pagbabago.',
  ],
};

// The model may select greeting and closing wording, but may not introduce clinical content.
export function sanitizePolishedDraft(value: unknown, tone: Locale, approvedDraft: string): string | null {
  if (typeof value !== 'string' || value.length > 4000 || detectRedFlags(value).redFlagDetected) return null;
  const canonical = approvedDraft.split('\n');
  const lines = value.trim().split('\n').map(line => line.trim()).filter(Boolean);
  const opening = lines.shift();
  const closing = lines.pop();
  if (!opening || !openings[tone].includes(opening) || !closing || !closings[tone].includes(closing)) return null;
  const middle = canonical.slice(1, -1).map(line => line.trim()).filter(Boolean);
  // Compare a multiset, not a set: every approved line must appear exactly once per occurrence.
  if (lines.length !== middle.length || [...lines].sort().join('\n') !== [...middle].sort().join('\n')) return null;
  return [opening, ...canonical.slice(1, -1), closing].join('\n');
}
