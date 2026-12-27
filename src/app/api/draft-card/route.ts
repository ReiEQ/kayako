import { NextResponse } from 'next/server';
import { detectRedFlags } from '@/data/redFlags';
import { getPolishBarriers, validateDraftRewrite, reconstructContextualDraft } from '@/lib/doctorDraftSafety';
import {
  generateStructuredJson,
  getGeminiPolishModel,
  DRAFT_DOCTOR_CARD_SCHEMA,
  type DraftDoctorCardResponse,
  type DraftFallbackReason,
} from '@/lib/gemini';
import {
  generateOfflineDoctorCard,
  WEEKLY_BUDGET_LABELS,
} from '@/lib/feasibilityEngine';
import { createDefaultConstraints } from '@/lib/storage';
import type {
  CarePlanItem,
  ConflictAssessment,
  Locale,
  PatientConstraints,
  WeeklyBudgetRange,
} from '@/types/kayako';

export const maxDuration = 30;

const MAX_REQUEST_LENGTH = 100_000;
const MAX_ITEMS = 40;
const POLISH_TIMEOUT_MS = 15_000;

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function line(value: unknown, max = 2000): value is string {
  return typeof value === 'string' && value.trim().length > 0 &&
    value.length <= max && !/[\r\n]/.test(value);
}

function approvedConflicts(values: unknown[]): ConflictAssessment[] | null {
  const result: ConflictAssessment[] = [];
  const ids = new Set<string>();
  for (const value of values) {
    if (!record(value) || value.includeInDoctorNote !== true || value.severity === 'fits') continue;
    const { id, carePlanItemId, itemName, originalInstruction, severity, source, reasonEn, reasonTl } = value;
    if (!line(id, 200) || !line(carePlanItemId, 200) || !line(itemName, 200) ||
        typeof originalInstruction !== 'string' || !originalInstruction.trim() || originalInstruction.length > 12000 ||
        !line(reasonEn) || !line(reasonTl) ||
        (severity !== 'schedule_clash' && severity !== 'cost_access_barrier') ||
        (source !== 'rule_engine' && source !== 'ai_consideration') || ids.has(id)) return null;
    ids.add(id);
    const optional = (v: unknown) => line(v) ? v : undefined;
    result.push({
      id, carePlanItemId, itemName, originalInstruction, severity, source,
      reasonEn, reasonTl, includeInDoctorNote: true,
      // Only the approved item's text is needed. No raw constraint chips are sent to Gemini.
      matchedRuleIds: Array.isArray(value.matchedRuleIds)
        ? value.matchedRuleIds.filter((id): id is string => typeof id === 'string' && /^RULE_\d{2}_[A-Z_]+$/.test(id)).slice(0, 10)
        : [],
      triggeredChips: [],
      draftQuestionEn: optional(value.draftQuestionEn),
      draftQuestionTl: optional(value.draftQuestionTl),
      doctorLeverEn: optional(value.doctorLeverEn),
      doctorLeverTl: optional(value.doctorLeverTl),
    });
  }
  return result;
}

function approvedItems(values: unknown[], conflicts: ConflictAssessment[]): CarePlanItem[] {
  const items: CarePlanItem[] = [];
  const ids = new Set<string>();
  for (const value of values) {
    if (!record(value) || typeof value.id !== 'string' || ids.has(value.id)) continue;
    const conflict = conflicts.find(c => c.carePlanItemId === value.id &&
      c.originalInstruction === value.originalInstruction && c.itemName === value.name);
    if (!conflict) continue;
    const category = value.category;
    if (category !== 'medication' && category !== 'lab' && category !== 'followup' && category !== 'lifestyle') continue;
    ids.add(value.id);
    items.push({ id: value.id, category, name: conflict.itemName, originalInstruction: conflict.originalInstruction });
  }
  return items;
}

function parseShift(label: unknown): PatientConstraints['shiftHours'] | undefined {
  if (typeof label !== 'string') return;
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label);
  if (!m) return;
  function time(h: string, min: string, period: string) {
    if (+h < 1 || +h > 12 || +min > 59) return null;
    return String(+h % 12 + (period.toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + min;
  }
  const startTime = time(m[1], m[2], m[3]);
  const endTime = time(m[4], m[5], m[6]);
  if (startTime && endTime) return { enabled: true, startTime, endTime };
}

function parseBudget(label: unknown): WeeklyBudgetRange {
  for (const [range, labels] of Object.entries(WEEKLY_BUDGET_LABELS)) {
    if (label === labels.en || label === labels.tl) return range as WeeklyBudgetRange;
  }
  return 'prefer_not_to_share';
}

// Narrow, non-clinical considerations that are not among the deterministic rules.
const edgeKinds = [
  {
    key: 'small_print',
    evidence: /(?:can.t|cannot|difficulty|hard to|hirap|hindi ma)\s*(?:read|reading|basahin|basa).{0,30}(?:small print|label|instructions|maliit|etiketa)/i,
    categories: ['medication', 'lab', 'followup', 'lifestyle'],
    reasonEn: 'Reading small print or written instructions may be difficult.',
    reasonTl: 'Maaaring mahirap basahin ang maliit na print o nakasulat na instructions.',
    questionEn: 'Could we review the instructions in a format that is easier for me to read?',
    questionTl: 'Pwede po bang i-review ang instructions sa format na mas madali kong basahin?',
  },
  {
    key: 'digital_access',
    evidence: /(?:no|without|limited|unstable|unreliable|walang|mahina ang)\s+(?:reliable\s+)?(?:internet|wi-fi|wifi|data connection|signal)/i,
    categories: ['followup'],
    reasonEn: 'Limited internet access may make digital follow-up difficult.',
    reasonTl: 'Maaaring mahirap ang digital follow-up dahil sa limitadong internet access.',
    questionEn: 'Could we discuss a way to receive follow-up instructions that works with my connection?',
    questionTl: 'Pwede po bang pag-usapan kung paano ko matatanggap ang follow-up instructions kahit limitado ang connection ko?',
  },
  {
    key: 'language_access',
    evidence: /(?:language barrier|can.t understand english|cannot understand english|hirap (?:po )?(?:mag|umintindi|intindihin).{0,20}english|hindi (?:ko )?maintindihan ang english)/i,
    categories: ['medication', 'lab', 'followup', 'lifestyle'],
    reasonEn: 'A language barrier may make written instructions hard to understand.',
    reasonTl: 'Maaaring mahirap intindihin ang instructions dahil sa language barrier.',
    questionEn: 'Could we review the instructions in language that is easier for me to understand?',
    questionTl: 'Pwede po bang i-review ang instructions sa wikang mas madali kong maintindihan?',
  },
];

function candidateEdges(items: CarePlanItem[], note: string, conflicts: ConflictAssessment[]): ConflictAssessment[] {
  const candidates: ConflictAssessment[] = [];
  for (const kind of edgeKinds) {
    for (const item of items) {
      if (!kind.categories.includes(item.category) ||
          !kind.evidence.test(note + '\n' + item.originalInstruction)) continue;
      const id = 'ai_' + kind.key + '_' + item.id;
      if (conflicts.some(c => c.id === id)) continue;
      candidates.push({
        id, carePlanItemId: item.id, itemName: item.name,
        originalInstruction: item.originalInstruction,
        severity: 'cost_access_barrier', source: 'ai_consideration',
        matchedRuleIds: [], triggeredChips: [],
        reasonEn: kind.reasonEn, reasonTl: kind.reasonTl,
        draftQuestionEn: kind.questionEn, draftQuestionTl: kind.questionTl,
        doctorLeverEn: kind.questionEn, doctorLeverTl: kind.questionTl,
        includeInDoctorNote: false,
      });
    }
  }
  return candidates;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_REQUEST_LENGTH) return NextResponse.json({ error: 'Request is too large.' }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  if (!record(body) || (body.locale !== 'en' && body.locale !== 'tl') ||
      !line(body.patientLabel, 200) || !Array.isArray(body.carePlanItems) ||
      !Array.isArray(body.sharedConflicts) || body.carePlanItems.length > MAX_ITEMS ||
      body.sharedConflicts.length > MAX_ITEMS ||
      (body.optionalNote !== undefined && (typeof body.optionalNote !== 'string' || body.optionalNote.length > 2000)) ||
      (body.sharedShiftHours !== undefined && typeof body.sharedShiftHours !== 'string') ||
      (body.sharedBudgetRangeLabel !== undefined && typeof body.sharedBudgetRangeLabel !== 'string')) {
    return NextResponse.json({ error: 'Invalid draft-card request.' }, { status: 400 });
  }

  const parsedConflicts = approvedConflicts(body.sharedConflicts);
  if (!parsedConflicts) return NextResponse.json({ error: 'Invalid approved conflicts.' }, { status: 400 });
  const sharedConflicts: ConflictAssessment[] = parsedConflicts;
  const patientLabel = body.patientLabel;
  const carePlanItems = approvedItems(body.carePlanItems, sharedConflicts);
  const constraints = createDefaultConstraints();
  constraints.optionalNote = typeof body.optionalNote === 'string' ? body.optionalNote.trim() : '';
  const shift = parseShift(body.sharedShiftHours);
  if (shift) {
    constraints.shiftHours = shift;
    constraints.includeShiftHoursInNote = true;
  }
  constraints.weeklyBudgetRange = parseBudget(body.sharedBudgetRangeLabel);
  constraints.includeBudgetRangeInNote = constraints.weeklyBudgetRange !== 'prefer_not_to_share';

  function offline(tone: Locale, context = constraints) {
    const text = generateOfflineDoctorCard({
      patientLabel, tone, assessments: sharedConflicts, constraints: context,
    });
    // An empty approved list might mean the patient withheld all barriers.
    return sharedConflicts.length ? text : text.replace(/^[^\n]*/, tone === 'en'
      ? 'Hi Doc! I have reviewed my care plan.'
      : 'Hi Doc! Nabasa ko po ang care plan ko.');
  }

  const fallback: DraftDoctorCardResponse = {
    draftTextEn: offline('en'), draftTextTl: offline('tl'),
    aiEdgeCases: [], usedFallback: true,
  };
  function logOutcome(status: 'success' | DraftFallbackReason) {
    // Do not log prompts, model text, identifiers, notes, or provider error bodies.
    console.info('[KayaKo Polish]', { status, durationMs: Date.now() - startedAt });
  }
  const fallbackResponse = (reason: DraftFallbackReason) => {
    logOutcome(reason);
    return NextResponse.json({ ...fallback, fallbackReason: reason });
  };
  if (!sharedConflicts.length) return fallbackResponse('no_shared_conflicts');
  if (detectRedFlags([
    constraints.optionalNote, ...sharedConflicts.map(c => c.originalInstruction),
    fallback.draftTextEn, fallback.draftTextTl,
  ].join('\n')).redFlagDetected) return fallbackResponse('safety_blocked');

  const candidates = candidateEdges(carePlanItems, constraints.optionalNote, sharedConflicts);

  try {
    // Only non-narrative context and grounded candidate indices leave our API.
    // The patient name, original text, notes, exact budget/shift and full drafts
    // are not needed by Gemini and are retained for deterministic reconstruction.
    const barriers = getPolishBarriers(sharedConflicts);
    const context = {
      locale: body.locale,
      sharedBarrierCount: sharedConflicts.length,
      scheduleClashCount: sharedConflicts.filter(c => c.severity === 'schedule_clash').length,
      costAccessCount: sharedConflicts.filter(c => c.severity === 'cost_access_barrier').length,
      barriers,
      candidates: candidates.map((edge, index) => ({
        id: index,
        kind: edgeKinds.find(kind => kind.reasonEn === edge.reasonEn)?.key,
        category: carePlanItems.find(item => item.id === edge.carePlanItemId)?.category,
      })),
    };
    const result = await generateStructuredJson<unknown>({
      schema: DRAFT_DOCTOR_CARD_SCHEMA,
      model: getGeminiPolishModel(),
      timeoutMs: POLISH_TIMEOUT_MS,
      redactErrorDetails: true,
      systemInstruction: [
        'Plan a warm, respectful patient-to-doctor message using the approved barrier topics in their supplied order. Return only structured integer selections. The server will write both languages using equivalent vetted language.',
        'opening: 0 thankful, 1 direct and practical, 2 appreciative and gentle. closing: 0 no extra gratitude, 1 guidance helps planning, 2 appreciation for help following the plan.',
        'For EVERY barrier id, return exactly one object with id, style (0 direct statement or 1 reflective patient-centered wording), and transition (0 none, 1 also, 2 in addition). Use the topic context to choose wording and avoid repetitive transitions. The first barrier uses no transition.',
        'Never invent ids, omit barriers, add new fields or write free text. The server replaces only known nonclinical lead clauses without adding duplicates; actual clinical question clauses and instructions remain unchanged.',
        'Select at most two candidate IDs of different kinds from the supplied list. These are already evidence-grounded practical considerations, not medical recommendations. If unsure or list is empty, return []. Never invent an ID.',
      ].join(' '),
      input: JSON.stringify(context),
    });
    if (!result.ok) return fallbackResponse(result.reason);
    const validated = validateDraftRewrite(result.data, candidates.length, barriers);
    if (!validated.ok) {
      // Categorical diagnostics only; never log model output or patient content.
      console.info('[KayaKo Polish validation]', { reason: validated.reason });
      return fallbackResponse('invalid_selection');
    }
    const selection = validated.value;
    const en = reconstructContextualDraft(fallback.draftTextEn, 'en', sharedConflicts, barriers, selection);
    const tl = reconstructContextualDraft(fallback.draftTextTl, 'tl', sharedConflicts, barriers, selection);
    if (!en || !tl) return fallbackResponse('safety_blocked');

    // Only existing, server-grounded candidates can become private suggestions.
    const aiEdgeCases: ConflictAssessment[] = [];
    const selectedKinds = new Set<string>();
    for (const index of selection.selectedConsiderationIds) {
      const match = candidates[index];
      if (selectedKinds.has(match.reasonEn)) continue;
      selectedKinds.add(match.reasonEn);
      aiEdgeCases.push(match);
    }

    const payload: DraftDoctorCardResponse = {
      draftTextEn: en, draftTextTl: tl,
      aiEdgeCases, usedFallback: false,
    };
    logOutcome('success');
    return NextResponse.json(payload);
  } catch {
    return fallbackResponse('api_error');
  }
}
