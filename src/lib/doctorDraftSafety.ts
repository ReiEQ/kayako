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




// Each topic has two equivalent, nonclinical expressions in both languages.
// These are the only new statements the AI can cause us to render.
const expressions = {
  work_meals: {
    en: ['My work hours or meal breaks make the timing difficult.', 'I find it hard to fit the timing around work or meals.'],
    tl: ['Mahirap po ang timing dahil sa oras ng trabaho o pagkain.', 'Hirap po akong itugma ang timing sa trabaho o meal breaks.'],
  },
  remembering: {
    en: ['Remembering the schedule during busy hours can be difficult.', 'I have concerns about remembering the schedule when my routine gets busy.'],
    tl: ['Mahirap po tandaan ang schedule kapag abala ako.', 'Concern ko po ang pag-alala sa schedule kapag busy ang routine ko.'],
  },
  weekday_schedule: {
    en: ['Weekday morning availability is a concern for me.', 'I find it difficult to arrange time on weekday mornings.'],
    tl: ['Concern ko po ang availability sa weekday mornings.', 'Mahirap po akong maglaan ng oras sa weekday mornings.'],
  },
  storage: {
    en: ['I do not have a refrigerator at home.', 'My concern is the lack of a refrigerator at home.'],
    tl: ['Wala po kaming refrigerator sa bahay.', 'Concern ko po na wala kaming ref sa bahay.'],
  },
  affordability: {
    en: ['I am concerned about keeping the expenses manageable.', 'Affordability is a practical concern for me.'],
    tl: ['Concern ko po kung paano kakayanin ang gastos.', 'Mahalaga po sa akin na abot-kaya ang gastos.'],
  },
  refills: {
    en: ['I usually buy in smaller batches, so planning refills is a concern.', 'My usual way of buying in smaller batches makes refill planning important.'],
    tl: ['Paunti-unti po ang bili ko, kaya concern ko ang pagplano ng refills.', 'Dahil paunti-unti po ako bumili, mahalaga ang maayos na refill planning.'],
  },
  lab_access: {
    en: ['Distance or cost makes access to lab services difficult.', 'I have concerns about getting to or affording a lab.'],
    tl: ['Mahirap po ang access sa lab dahil sa layo o gastos.', 'Concern ko po ang pagpunta sa lab o ang gastos dito.'],
  },
  followup_access: {
    en: ['Arranging an in-person follow-up is difficult for me.', 'I have practical concerns about making an in-person visit.'],
    tl: ['Mahirap po para sa akin ang mag-arrange ng in-person follow-up.', 'May praktikal po akong concern sa pagpunta sa in-person visit.'],
  },
  daily_routine: {
    en: ['The timing is difficult to fit into my daily routine.', 'I am concerned about how this fits my usual schedule.'],
    tl: ['Mahirap po itugma ang timing sa daily routine ko.', 'Concern ko po kung paano ito babagay sa usual schedule ko.'],
  },
  small_print: {
    en: ['Reading small print or written instructions may be difficult for me.', 'I have concerns about reading written instructions.'],
    tl: ['Maaaring mahirap po para sa akin ang maliit na print o written instructions.', 'Concern ko po ang pagbabasa ng written instructions.'],
  },
  digital_access: {
    en: ['Limited internet access may be a practical difficulty.', 'I have concerns about access to a reliable internet connection.'],
    tl: ['Maaaring maging balakid po ang limitadong internet access.', 'Concern ko po ang access sa maayos na internet connection.'],
  },
  language_access: {
    en: ['Understanding written instructions in the language used may be difficult.', 'I have concerns about understanding the language of the instructions.'],
    tl: ['Maaaring mahirap po intindihin ang wikang gamit sa instructions.', 'Concern ko po ang pag-intindi sa wika ng instructions.'],
  },
  schedule: {
    en: ['I have practical concerns about the schedule.', 'Timing is something I would like to discuss.'],
    tl: ['May concern po ako sa schedule.', 'Gusto ko po sanang pag-usapan ang timing.'],
  },
  access: {
    en: ['I have practical concerns about access or cost.', 'I would appreciate discussing this practical barrier.'],
    tl: ['May concern po ako sa access o gastos.', 'Gusto ko po sanang pag-usapan ang praktikal na balakid na ito.'],
  },
} satisfies Record<string, Record<Locale, [string, string]>>;

type Topic = keyof typeof expressions;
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
// line for each approved conflict before inserting a nonclinical explanation.
// All item names, questions, shared context, multiline notes and the original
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
    const explanation = barrier.topics.map(topic => expressions[topic][tone][choice.style]).join(' ');
    const link = i === 0 ? '' : transitions[tone][choice.transition];
    const connected = link && !(tone === 'en' && explanation.startsWith('I '))
      ? link + explanation[0].toLowerCase() + explanation.slice(1)
      : link + explanation;
    lines[i + 1] = prefix + connected + ' ' + question;
  }
  // Insert gratitude before the immutable safety assurance, not instead of it.
  const closing = gratitude[tone][rewrite.closing];
  if (closing) lines.splice(lines.length - 1, 0, closing);
  const result = lines.join('\n');
  return detectRedFlags(result).redFlagDetected ? null : result;
}
