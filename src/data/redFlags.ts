// keyword safeguard only; this does not diagnose or rule out an emergency.
export const RED_FLAG_PATTERNS_EN = [
  'chest pain',
  'difficulty breathing',
  'shortness of breath',
  'trouble breathing',
  'fainting',
  'passed out',
  'uncontrolled bleeding',
  'coughing blood',
  'vomiting blood',
  'severe allergic',
  'throat swelling',
  'face swelling',
  'seizure',
  'suicidal',
  'want to end my life',
];

export const RED_FLAG_PATTERNS_TL = [
  'pananakit ng dibdib',
  'masakit ang dibdib',
  'hirap huminga',
  'nahihirapang huminga',
  'nahimatay',
  'nawalan ng malay',
  'matinding pagdurugo',
  'sumusuka ng dugo',
  'pamamaga ng mukha',
  'pamamaga ng lalamunan',
  'kombulsyon',
];

export function detectRedFlags(text: string): {
  redFlagDetected: boolean;
  redFlagMatchedTerms: string[];
} {
  const normalized = text.toLowerCase().replace(/\s+/g, ' ');
  const redFlagMatchedTerms = [...RED_FLAG_PATTERNS_EN, ...RED_FLAG_PATTERNS_TL]
    .filter((term) => normalized.includes(term));

  return {
    redFlagDetected: redFlagMatchedTerms.length > 0,
    redFlagMatchedTerms,
  };
}
