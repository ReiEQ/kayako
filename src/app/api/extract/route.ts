import { NextResponse } from 'next/server';
import { detectRedFlags } from '@/data/redFlags';
import {
  EXTRACT_CARE_PLAN_SCHEMA,
  generateStructuredJson,
  type ExtractCarePlanResponse,
  type SupportedImageMimeType,
} from '@/lib/gemini';
import type {
  CarePlanItem,
  CarePlanItemCategory,
  MedicationCourseType,
} from '@/types/kayako';

export const maxDuration = 30;

const MAX_TEXT_LENGTH = 12_000;
const MAX_BASE64_LENGTH = 6_000_000;

const ALLOWED_IMAGE_MIME_TYPES: readonly SupportedImageMimeType[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

const ALLOWED_CATEGORIES: readonly CarePlanItemCategory[] = [
  'medication',
  'lab',
  'followup',
  'lifestyle',
] as const;

const ALLOWED_COURSE_TYPES: readonly MedicationCourseType[] = [
  'short_course_antibiotic',
  'maintenance',
  'as_needed',
  'na',
] as const;

const SYSTEM_INSTRUCTION = [
  'You are a careful clinical-assist care-plan extractor for KayaKo (E-Konsulta Medical Clinic).',
  'Extract ONLY care-plan items explicitly stated in the provided pasted text or printed/digital e-Rx image.',
  'Preserve each item’s originalInstruction word-for-word (verbatim) from the source.',
  'NEVER invent dosages, frequencies, diagnoses, lab tests, or medical advice.',
  'Categorize each item as exactly one of: medication, lab, followup, lifestyle.',
  'Populate optional boolean/numeric flags (frequencyPerDay, requiresMeals, requiresFasting, weekdayMorningOnly, requiresRefrigeration, isBrandedOrHighCost, courseType, inPersonVisitRequired) ONLY when clearly supported by the instruction text.',
  'If an input image is blurry, cropped, unreadable, or handwritten cursive that cannot be reliably read, set unreadableWarning to true and return an empty items array.',
  'If no care-plan items can be found in the input, set unreadableWarning to true and return an empty items array.',
].join('\n');

const SAMPLE_ERX_FALLBACK_ITEMS: CarePlanItem[] = [
  {
    id: 'sample_erx_1',
    category: 'medication',
    name: 'Amoxicillin 500mg',
    originalInstruction:
      'Amoxicillin 500mg 3 times a day with meals for 7 days.',
    frequencyPerDay: 3,
    requiresMeals: true,
    courseType: 'short_course_antibiotic',
  },
  {
    id: 'sample_erx_2',
    category: 'lab',
    name: 'Fasting Blood Sugar (FBS) & CBC',
    originalInstruction:
      'Fasting Blood Sugar & CBC on a weekday morning.',
    requiresFasting: true,
    weekdayMorningOnly: true,
  },
  {
    id: 'sample_erx_3',
    category: 'followup',
    name: '1-Week Clinic Follow-Up',
    originalInstruction:
      'Return for a face-to-face follow-up in 1 week.',
    inPersonVisitRequired: true,
  },
];

interface ExtractRequestBody {
  mode?: unknown;
  text?: unknown;
  imageBase64?: unknown;
  imageMimeType?: unknown;
  isSampleErx?: unknown;
}

interface RawGeminiExtractPayload {
  unreadableWarning?: unknown;
  items?: unknown;
}

function isSupportedImageMimeType(value: unknown): value is SupportedImageMimeType {
  return (
    typeof value === 'string' &&
    ALLOWED_IMAGE_MIME_TYPES.includes(value as SupportedImageMimeType)
  );
}

function stripDataUrlPrefix(value: string): string {
  return value.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, '').trim();
}

function inferCategoryFromLine(line: string): CarePlanItemCategory {
  if (
    /\b(mg|ml|tablet|tab|capsule|cap|insulin|syrup|drop|antibiotic|twice daily|once daily|times a day|with meals|3x|2x|1x)\b/i.test(
      line
    )
  ) {
    return 'medication';
  }
  if (
    /\b(lab|fbs|fasting|blood|cbc|hba1c|urinalysis|creatinine|lipid|x-ray|test|panel)\b/i.test(
      line
    )
  ) {
    return 'lab';
  }
  if (
    /\b(follow-up|follow up|balik|clinic visit|return|check-in|check in|consult)\b/i.test(
      line
    )
  ) {
    return 'followup';
  }
  return 'lifestyle';
}

function fallbackParseCarePlanText(rawText: string): CarePlanItem[] {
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
      ...(category === 'medication' &&
      /\b(meal|meals|breakfast|lunch|dinner|kain)\b/i.test(line)
        ? { requiresMeals: true }
        : {}),
      ...(category === 'lab' && /\b(fast|fasting|ayuno)\b/i.test(line)
        ? { requiresFasting: true }
        : {}),
      ...(category === 'lab' && /\b(weekday|morning|am|umaga)\b/i.test(line)
        ? { weekdayMorningOnly: true }
        : {}),
      ...(category === 'medication' &&
      /\b(refrigerat|fridge|ref|2[–-]8|cold storage)\b/i.test(line)
        ? { requiresRefrigeration: true }
        : {}),
      ...(category === 'medication' &&
      /\b(antibiotic|amoxic|co-amox|7 days|full course)\b/i.test(line)
        ? { courseType: 'short_course_antibiotic' as const }
        : {}),
      ...(category === 'followup' &&
      /\b(in-person|face-to-face|clinic|return)\b/i.test(line)
        ? { inPersonVisitRequired: true }
        : {}),
    };
  });
}

function sanitizeExtractedItems(rawItems: unknown, prefix: string): CarePlanItem[] {
  if (!Array.isArray(rawItems)) return [];

  const sanitized: CarePlanItem[] = [];
  rawItems.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const record = entry as Record<string, unknown>;

    const rawName = typeof record.name === 'string' ? record.name.trim() : '';
    const rawInstruction =
      typeof record.originalInstruction === 'string'
        ? record.originalInstruction.trim()
        : '';

    if (!rawName || !rawInstruction) return;

    const category: CarePlanItemCategory =
      typeof record.category === 'string' &&
      ALLOWED_CATEGORIES.includes(record.category as CarePlanItemCategory)
        ? (record.category as CarePlanItemCategory)
        : inferCategoryFromLine(rawInstruction);

    const rawId = typeof record.id === 'string' ? record.id.trim() : '';
    const id = rawId || `${prefix}_${index + 1}`;

    const item: CarePlanItem = {
      id,
      category,
      name: rawName.slice(0, 80),
      originalInstruction: rawInstruction,
    };

    if (
      typeof record.frequencyPerDay === 'number' &&
      Number.isFinite(record.frequencyPerDay) &&
      record.frequencyPerDay >= 1 &&
      record.frequencyPerDay <= 12
    ) {
      item.frequencyPerDay = Math.round(record.frequencyPerDay);
    }

    if (typeof record.requiresMeals === 'boolean') {
      item.requiresMeals = record.requiresMeals;
    }
    if (typeof record.requiresFasting === 'boolean') {
      item.requiresFasting = record.requiresFasting;
    }
    if (typeof record.weekdayMorningOnly === 'boolean') {
      item.weekdayMorningOnly = record.weekdayMorningOnly;
    }
    if (typeof record.requiresRefrigeration === 'boolean') {
      item.requiresRefrigeration = record.requiresRefrigeration;
    }
    if (typeof record.isBrandedOrHighCost === 'boolean') {
      item.isBrandedOrHighCost = record.isBrandedOrHighCost;
    }
    if (
      typeof record.courseType === 'string' &&
      ALLOWED_COURSE_TYPES.includes(record.courseType as MedicationCourseType)
    ) {
      item.courseType = record.courseType as MedicationCourseType;
    }
    if (typeof record.inPersonVisitRequired === 'boolean') {
      item.inPersonVisitRequired = record.inPersonVisitRequired;
    }

    sanitized.push(item);
  });

  return sanitized;
}

function runCombinedRedFlagCheck(
  rawText: string | undefined,
  items: CarePlanItem[]
): { redFlagDetected: boolean; redFlagMatchedTerms: string[] } {
  const combined = [
    rawText ?? '',
    ...items.map((item) => `${item.name} ${item.originalInstruction}`),
  ].join('\n');

  return detectRedFlags(combined);
}

export async function POST(request: Request) {
  let body: ExtractRequestBody;
  try {
    body = (await request.json()) as ExtractRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const mode = body.mode;
  if (mode !== 'text' && mode !== 'image') {
    return NextResponse.json(
      { error: 'Field "mode" must be "text" or "image".' },
      { status: 400 }
    );
  }

  if (mode === 'text') {
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      return NextResponse.json(
        { error: 'Field "text" is required for mode="text".' },
        { status: 400 }
      );
    }
    if (rawText.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Care plan text exceeds ${MAX_TEXT_LENGTH} characters.` },
        { status: 400 }
      );
    }

    const aiResult = await generateStructuredJson<RawGeminiExtractPayload>({
      // Pasted text has its own model; the image branch still uses GEMINI_MODEL.
      model: process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.5-flash-lite',
      systemInstruction: SYSTEM_INSTRUCTION,
      schema: EXTRACT_CARE_PLAN_SCHEMA,
      input: [
        'Extract all explicit care-plan items from this pasted patient care plan text.',
        'Keep every originalInstruction verbatim.',
        '',
        rawText,
      ].join('\n'),
    });

    const extracted = aiResult.ok && aiResult.data && Array.isArray(aiResult.data.items)
      ? sanitizeExtractedItems(aiResult.data.items, 'ai_text') : [];
    // Text extraction is accepted only when every instruction is present verbatim.
    if (!aiResult.ok || !aiResult.data || !extracted.length ||
        !extracted.every(item => rawText.includes(item.originalInstruction))) {
      const items = fallbackParseCarePlanText(rawText);
      const flags = runCombinedRedFlagCheck(rawText, items);
      const payload: ExtractCarePlanResponse = {
        items,
        redFlagDetected: flags.redFlagDetected,
        redFlagMatchedTerms: flags.redFlagMatchedTerms,
        unreadableWarning: items.length === 0,
        usedFallback: true,
      };
      return NextResponse.json(payload);
    }

    const items = extracted;
    const flags = runCombinedRedFlagCheck(rawText, items);
    const unreadableWarning =
      Boolean(aiResult.data.unreadableWarning) || items.length === 0;

    const payload: ExtractCarePlanResponse = {
      items,
      redFlagDetected: flags.redFlagDetected,
      redFlagMatchedTerms: flags.redFlagMatchedTerms,
      unreadableWarning,
      usedFallback: false,
    };
    return NextResponse.json(payload);
  }

  // mode === 'image'
  const rawBase64 =
    typeof body.imageBase64 === 'string' ? stripDataUrlPrefix(body.imageBase64) : '';
  const imageMimeType = body.imageMimeType;
  const isSampleErx = body.isSampleErx === true;

  if (!rawBase64) {
    return NextResponse.json(
      { error: 'Field "imageBase64" is required for mode="image".' },
      { status: 400 }
    );
  }
  if (rawBase64.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: 'Uploaded image is too large. Please use an image under 4 MB.' },
      { status: 400 }
    );
  }
  if (!isSupportedImageMimeType(imageMimeType)) {
    return NextResponse.json(
      { error: 'Field "imageMimeType" must be image/png, image/jpeg, or image/webp.' },
      { status: 400 }
    );
  }

  const aiResult = await generateStructuredJson<RawGeminiExtractPayload>({
    systemInstruction: SYSTEM_INSTRUCTION,
    schema: EXTRACT_CARE_PLAN_SCHEMA,
    input: [
      {
        type: 'text',
        text: 'Read this printed or digital e-Rx / care-plan image and extract all explicit medications, lab tests, follow-ups, and lifestyle instructions verbatim. If the image is blurry or handwritten cursive and cannot be read reliably, set unreadableWarning=true and items=[].',
      },
      {
        type: 'image',
        data: rawBase64,
        mime_type: imageMimeType,
      },
    ],
  });

  if (!aiResult.ok || !aiResult.data || !Array.isArray(aiResult.data.items)) {
    if (isSampleErx) {
      const payload: ExtractCarePlanResponse = {
        items: SAMPLE_ERX_FALLBACK_ITEMS,
        redFlagDetected: false,
        redFlagMatchedTerms: [],
        unreadableWarning: false,
        usedFallback: true,
      };
      return NextResponse.json(payload);
    }

    const payload: ExtractCarePlanResponse = {
      items: [],
      redFlagDetected: false,
      redFlagMatchedTerms: [],
      unreadableWarning: true,
      usedFallback: true,
    };
    return NextResponse.json(payload);
  }

  const items = sanitizeExtractedItems(aiResult.data.items, 'ai_erx');
  if (isSampleErx && (items.length !== SAMPLE_ERX_FALLBACK_ITEMS.length ||
      !SAMPLE_ERX_FALLBACK_ITEMS.every(expected =>
        items.some(item => item.originalInstruction === expected.originalInstruction)))) {
    return NextResponse.json({
      items: SAMPLE_ERX_FALLBACK_ITEMS,
      redFlagDetected: false, redFlagMatchedTerms: [], unreadableWarning: false, usedFallback: true,
    } satisfies ExtractCarePlanResponse);
  }
  const flags = runCombinedRedFlagCheck(undefined, items);
  const unreadableWarning =
    Boolean(aiResult.data.unreadableWarning) || items.length === 0;

  const payload: ExtractCarePlanResponse = {
    items,
    redFlagDetected: flags.redFlagDetected,
    redFlagMatchedTerms: flags.redFlagMatchedTerms,
    unreadableWarning,
    usedFallback: false,
  };
  return NextResponse.json(payload);
}
