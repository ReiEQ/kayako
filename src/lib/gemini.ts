import { GoogleGenAI } from '@google/genai';
import type { CarePlanItem, ConflictAssessment } from '../types/kayako';

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

export const DEFAULT_GEMINI_TIMEOUT_MS = 25_000;

export type SupportedImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export type GeminiMultimodalInputPart =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mime_type: SupportedImageMimeType };

export type GeminiFailureReason =
  | 'missing_api_key'
  | 'timeout'
  | 'api_error'
  | 'invalid_json';

export type GeminiJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: GeminiFailureReason; error?: string };

export interface ExtractCarePlanResponse {
  items: CarePlanItem[];
  redFlagDetected: boolean;
  redFlagMatchedTerms: string[];
  unreadableWarning: boolean;
  usedFallback: boolean;
}

export interface DraftDoctorCardResponse {
  draftTextEn: string;
  draftTextTl: string;
  aiEdgeCases: ConflictAssessment[];
  usedFallback: boolean;
}

export interface GenerateStructuredJsonOptions {
  input: string | GeminiMultimodalInputPart[];
  systemInstruction: string;
  schema: Record<string, unknown>;
  model?: string;
  timeoutMs?: number;
}

/**
 * Shared JSON schema for POST /api/extract (Phase 4B - Raye).
 */
export const EXTRACT_CARE_PLAN_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    unreadableWarning: {
      type: 'boolean',
      description:
        'True if the input image is blurry, cropped, handwritten cursive, or otherwise cannot be reliably read.',
    },
    items: {
      type: 'array',
      description:
        'Structured care-plan items explicitly present in the input text or image. Never invent dosages or instructions.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          category: {
            type: 'string',
            enum: ['medication', 'lab', 'followup', 'lifestyle'],
          },
          name: {
            type: 'string',
            description: 'Short display name (e.g., "Metformin 500mg").',
          },
          originalInstruction: {
            type: 'string',
            description:
              'Verbatim clinician instruction preserved word-for-word from the source.',
          },
          frequencyPerDay: { type: 'number' },
          requiresMeals: { type: 'boolean' },
          requiresFasting: { type: 'boolean' },
          weekdayMorningOnly: { type: 'boolean' },
          requiresRefrigeration: { type: 'boolean' },
          isBrandedOrHighCost: { type: 'boolean' },
          courseType: {
            type: 'string',
            enum: ['short_course_antibiotic', 'maintenance', 'as_needed', 'na'],
          },
          inPersonVisitRequired: { type: 'boolean' },
        },
        required: ['id', 'category', 'name', 'originalInstruction'],
      },
    },
  },
  required: ['unreadableWarning', 'items'],
};

/**
 * Shared JSON schema for POST /api/draft-card (Phase 4B - Marco).
 */
export const DRAFT_DOCTOR_CARD_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    draftTextEn: {
      type: 'string',
      description:
        'Respectful, non-apologetic English message asking the doctor practical feasibility questions. Only reference sharedConflicts.',
    },
    draftTextTl: {
      type: 'string',
      description:
        'Polite Taglish message asking the doctor practical feasibility questions. Only reference sharedConflicts.',
    },
    aiEdgeCases: {
      type: 'array',
      description:
        'Optional (0 to 2) genuine practical barriers not already covered by rule_engine. Leave empty if none.',
      items: {
        type: 'object',
        properties: {
          carePlanItemId: { type: 'string' },
          itemName: { type: 'string' },
          originalInstruction: { type: 'string' },
          severity: {
            type: 'string',
            enum: ['schedule_clash', 'cost_access_barrier'],
          },
          reasonEn: { type: 'string' },
          reasonTl: { type: 'string' },
          doctorLeverEn: { type: 'string' },
          doctorLeverTl: { type: 'string' },
          draftQuestionEn: { type: 'string' },
          draftQuestionTl: { type: 'string' },
        },
        required: [
          'carePlanItemId',
          'itemName',
          'originalInstruction',
          'severity',
          'reasonEn',
          'reasonTl',
        ],
      },
    },
  },
  required: ['draftTextEn', 'draftTextTl', 'aiEdgeCases'],
};

/**
 * Reads the server-side Gemini API key without exposing it to client bundles.
 */
export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey() !== null;
}

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

class GeminiTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Gemini request timed out after ${timeoutMs}ms`);
    this.name = 'GeminiTimeoutError';
  }
}

/**
 * Races a promise against a timer and clears the timer in finally so serverless
 * runtimes do not keep dangling handles open.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = DEFAULT_GEMINI_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new GeminiTimeoutError(timeoutMs)), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function toSafeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message.slice(0, 240);
  return 'Unexpected Gemini API error';
}

/**
 * Calls the @google/genai Interactions API with store: false (privacy-safe),
 * structured JSON schema output, and a strict server timeout.
 */
export async function generateStructuredJson<T>(
  options: GenerateStructuredJsonOptions
): Promise<GeminiJsonResult<T>> {
  const client = createGeminiClient();
  if (!client) {
    return {
      ok: false,
      reason: 'missing_api_key',
      error: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  const model = options.model?.trim() || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model,
        system_instruction: options.systemInstruction,
        store: false,
        input: options.input,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: options.schema,
        },
      }),
      timeoutMs
    );

    const rawText = interaction.output_text;
    if (!rawText || typeof rawText !== 'string') {
      const error = 'Gemini returned an empty response body.';
      console.warn('[KayaKo Gemini]', 'invalid_json', error);
      return {
        ok: false,
        reason: 'invalid_json',
        error,
      };
    }

    try {
      const parsed = JSON.parse(stripJsonCodeFence(rawText)) as T;
      return { ok: true, data: parsed };
    } catch (parseErr) {
      const error = toSafeErrorMessage(parseErr);
      console.warn('[KayaKo Gemini]', 'invalid_json', error);
      return {
        ok: false,
        reason: 'invalid_json',
        error,
      };
    }
  } catch (err) {
    if (err instanceof GeminiTimeoutError) {
      console.warn('[KayaKo Gemini]', 'timeout', err.message);
      return {
        ok: false,
        reason: 'timeout',
        error: err.message,
      };
    }
    const error = toSafeErrorMessage(err);
    console.warn('[KayaKo Gemini]', 'api_error', error);
    return {
      ok: false,
      reason: 'api_error',
      error,
    };
  }
}
