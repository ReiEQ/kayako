import type { ConflictAssessment, Locale } from '../types/kayako';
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




// Only rewrite exact, known nonclinical lead clauses from the deterministic
// rule engine. The question after the em dash is never rewritten. Questions
// that already express the barrier without a separate lead stay untouched.
type Topic = 'work_meals' | 'remembering' | 'weekday_schedule' | 'storage' |
  'affordability' | 'refills' | 'lab_access' | 'followup_access' | 'daily_routine' |
  'small_print' | 'digital_access' | 'language_access' | 'schedule' | 'access';

const leadRewrites: Partial<Record<Topic, Record<Locale, { original: string; options: [string, string] }>>> = {
  work_meals: {
    en: { original: 'My work hours or meal breaks make this schedule hard to follow',
      options: ['It is hard to fit this schedule around my work hours or meal breaks', 'My work hours or meal breaks make the timing difficult'] },
    tl: { original: 'Mahirap po itong tugmaan dahil sa oras ng shift o hindi fixed na meal breaks',
      options: ['Hirap po akong itugma ito sa oras ng shift o pabago-bagong meal breaks', 'Dahil po sa oras ng shift o hindi regular na meal breaks, mahirap sundin ang schedule'] },
  },
  remembering: {
    en: { original: 'I sometimes struggle to remember mid-shift doses',
      options: ['I sometimes have trouble remembering doses during my shift', 'Remembering my doses mid-shift is sometimes difficult'] },
    tl: { original: 'Minsan po nalilimutan ko ang dose sa gitna ng shift',
      options: ['Minsan po ay hirap akong maalala ang dose sa gitna ng shift', 'May mga pagkakataon pong nalilimutan ko ang dose habang nasa shift'] },
  },
  weekday_schedule: {
    en: { original: 'Weekday mornings are difficult with my schedule',
      options: ['It is hard to make time on weekday mornings', 'My schedule makes weekday mornings difficult'] },
    tl: { original: 'Mahirap po para sa akin ang weekday morning',
      options: ['Hirap po akong maglaan ng oras sa weekday mornings', 'Hindi po madali para sa akin ang weekday morning schedule'] },
  },
  storage: {
    en: { original: 'We do not have a refrigerator at home',
      options: ['There is no refrigerator at our home', 'We have no refrigerator at home'] },
    tl: { original: 'Wala po kaming ref sa bahay',
      options: ['Wala po kaming refrigerator sa bahay', 'Wala po kaming magagamit na ref sa bahay'] },
  },
  refills: {
    en: { original: 'I usually buy in smaller batches',
      options: ['I usually buy in small quantities', 'I tend to buy in smaller batches'] },
    tl: { original: 'Paunti-unti o lingguhan po ang bili ko',
      options: ['Lingguhan o paunti-unti po ako bumili', 'Karaniwan po ay tingi o lingguhan ang bili ko'] },
  },
  followup_access: {
    en: { original: 'An in-person trip is difficult right now',
      options: ['It is difficult for me to travel in person right now', 'Making an in-person trip is hard for me at the moment'] },
    tl: { original: 'Mahirap po makabiyahe para sa face-to-face follow-up',
      options: ['Hirap po akong bumiyahe para sa face-to-face follow-up', 'Mahirap po ang pagbiyahe ko para sa in-person follow-up'] },
  },
};

const ruleTopics: Record<string, Topic> = {
  RULE_01_SHIFT_MEALS: 'work_meals',
  RULE_02_MIDSHIFT_FORGET: 'remembering',
  RULE_03_WEEKDAY_LAB: 'weekday_schedule',
  RULE_04_NO_FRIDGE: 'storage',
  RULE_05_GENERIC_LEVER: 'affordability',
  RULE_06_TINGI_COURSE: 'refills',
  RULE_07_SPACE_LABS: 'affordability',
  RULE_08_PUBLIC_LAB: 'lab_access',
  RULE_09_FOLLOWUP_TRAVEL: 'followup_access',
  RULE_10_LIFESTYLE_SHIFT: 'daily_routine',
};
const edgeTopics: Record<string, Topic> = {
  'Reading small print or written instructions may be difficult.': 'small_print',
  'Limited internet access may make digital follow-up difficult.': 'digital_access',
  'A language barrier may make written instructions hard to understand.': 'language_access',
};

export interface PolishBarrier {
  id: number;
  topics: Topic[];
}

// Request-local numeric IDs, never patient/item identifiers. Each approved
// conflict is represented once, with all its distinct known rule topics.
export function getPolishBarriers(conflicts: ConflictAssessment[]): PolishBarrier[] {
  return conflicts.filter(c => c.includeInDoctorNote && c.severity !== 'fits').map((c, id) => {
    const topics = c.matchedRuleIds.flatMap(rule => Object.hasOwn(ruleTopics, rule) ? [ruleTopics[rule]] : []);
    if (c.source === 'ai_consideration' && Object.hasOwn(edgeTopics, c.reasonEn)) topics.push(edgeTopics[c.reasonEn]);
    if (!topics.length) topics.push(c.severity === 'schedule_clash' ? 'schedule' : 'access');
    return { id, topics: [...new Set(topics)] };
  });
}

const transitions: Record<Locale, string[]> = {
  en: ['', 'Also, ', 'In addition, '],
  tl: ['', 'Bukod po rito, ', 'Dagdag pa po, '],
};
const gratitude: Record<Locale, string[]> = {
  en: ['', 'Your guidance would help me plan ahead.', 'I appreciate your help in finding a way to follow my care plan.'],
  tl: ['', 'Makakatulong po ang guidance ninyo sa pagplano ko.', 'Salamat po sa tulong ninyo para masunod ko ang care plan.'],
};

interface BarrierRewrite { id: number; style: number; transition: number }
export interface DraftRewrite {
  opening: number;
  barriers: BarrierRewrite[];
  closing: number;
  selectedConsiderationIds: number[];
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function index(value: unknown, count: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < count;
}
export type RewriteFailure = 'shape' | 'opening_or_closing' | 'barrier_coverage' | 'barrier_choice' | 'consideration_choice';

// The validator checks structure, not exact prose/punctuation. No arbitrary
// model text is ever inserted; both languages use the same validated choices.
export function validateDraftRewrite(value: unknown, candidateCount: number, barriers: PolishBarrier[]):
  { ok: true; value: DraftRewrite } | { ok: false; reason: RewriteFailure } {
  if (!object(value) || Object.keys(value).length !== 4) return { ok: false, reason: 'shape' };
  if (!index(value.opening, openings.en.length) || !index(value.closing, gratitude.en.length))
    return { ok: false, reason: 'opening_or_closing' };
  if (!Array.isArray(value.barriers) || value.barriers.length !== barriers.length)
    return { ok: false, reason: 'barrier_coverage' };
  const allowed = new Set(barriers.map(b => b.id));
  const seen = new Set<number>();
  const choices: BarrierRewrite[] = [];
  for (const b of value.barriers) {
    if (!object(b) || Object.keys(b).length !== 3 || !index(b.style, 2) || !index(b.transition, 3))
      return { ok: false, reason: 'barrier_choice' };
    if (typeof b.id !== 'number' || !allowed.has(b.id) || seen.has(b.id))
      return { ok: false, reason: 'barrier_coverage' };
    seen.add(b.id);
    choices.push({ id: b.id, style: b.style, transition: b.transition });
  }
  const ids = value.selectedConsiderationIds;
  if (!Array.isArray(ids) || ids.length > 2 || !ids.every(id => index(id, candidateCount)) || new Set(ids).size !== ids.length)
    return { ok: false, reason: 'consideration_choice' };
  return { ok: true, value: { opening: value.opening, closing: value.closing, barriers: choices, selectedConsiderationIds: [...ids] } };
}

// Reconstruct from the offline draft, asserting the exact expected question
// line for each approved conflict before replacing a known nonclinical lead.
// All item names, clinical question clauses, shared context, multiline notes and the original
// clinician-approval closing remain intact. Original instructions stay in the
// untouched conflict cards and structured Doctor Brief.
export function reconstructContextualDraft(
  approvedDraft: string, tone: Locale, conflicts: ConflictAssessment[],
  barriers: PolishBarrier[], rewrite: DraftRewrite,
): string | null {
  const shared = conflicts.filter(c => c.includeInDoctorNote && c.severity !== 'fits');
  const lines = approvedDraft.split('\n');
  if (shared.length !== barriers.length || lines.length < shared.length + 2) return null;
  lines[0] = openings[tone][rewrite.opening];
  for (const [i, conflict] of shared.entries()) {
    const barrier = barriers[i];
    const choice = rewrite.barriers.find(b => b.id === barrier.id);
    if (!choice) return null;
    const question = (tone === 'en' ? conflict.draftQuestionEn ?? conflict.reasonEn : conflict.draftQuestionTl ?? conflict.reasonTl);
    const prefix = tone === 'en' ? `• For ${conflict.itemName}: ` : `• Para po sa ${conflict.itemName}: `;
    if (lines[i + 1] !== prefix + question) return null;
    let usedTransition = false;
    const refined = question.split(/(?<=\?) /).map(part => {
      if (conflict.source !== 'rule_engine') return part;
      for (const topic of barrier.topics) {
        const lead = leadRewrites[topic]?.[tone];
        if (!lead || !part.startsWith(lead.original + ' — ')) continue;
        const suffix = part.slice(lead.original.length); // includes the untouched question
        if (!suffix.endsWith('?')) continue;
        const explanation = lead.options[choice.style];
        const link = i === 0 || usedTransition ? '' : transitions[tone][choice.transition];
        usedTransition = true;
        const connected = link && !(tone === 'en' && explanation.startsWith('I '))
          ? link + explanation[0].toLowerCase() + explanation.slice(1)
          : link + explanation;
        return connected + suffix;
      }
      // Never prepend a paraphrase to an already complete or unfamiliar question.
      return part;
    }).join(' ');
    lines[i + 1] = prefix + refined;
  }
  // Insert gratitude before the immutable safety assurance, not instead of it.
  const closing = gratitude[tone][rewrite.closing];
  if (closing) lines.splice(lines.length - 1, 0, closing);
  const result = lines.join('\n');
  return detectRedFlags(result).redFlagDetected ? null : result;
}
