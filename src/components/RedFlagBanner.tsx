import type { KayaKoDictionary } from '@/i18n';

export interface RedFlagBannerProps {
  matchedTerms: string[];
  dictionary: KayaKoDictionary;
}

export default function RedFlagBanner({ matchedTerms, dictionary }: RedFlagBannerProps) {
  if (matchedTerms.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] p-4 text-[#7F1D1D]"
    >
      <div className="flex items-start gap-3">
        <svg
          className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>

        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="text-sm font-bold text-[#DC2626] sm:text-base">
            {dictionary.redFlag.title}
          </h2>
          <p className="text-sm leading-6 text-[#7F1D1D]">
            {dictionary.redFlag.description}
          </p>
          <p className="text-sm font-semibold text-[#991B1B]">
            {dictionary.redFlag.emergencyCta}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-semibold text-[#991B1B]">
              {dictionary.redFlag.matchedTermsLabel}:
            </span>
            {matchedTerms.map((term) => (
              <span
                key={term}
                className="inline-flex items-center rounded-full border border-[#FCA5A5] bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B]"
              >
                {term}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
