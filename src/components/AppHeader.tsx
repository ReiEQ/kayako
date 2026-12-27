'use client';

import type { KayaKoDictionary } from '@/i18n';
import type { ActiveRoleView, Locale } from '@/types/kayako';

export interface AppHeaderProps {
  locale: Locale;
  activeView: ActiveRoleView;
  hasUnreadBrief: boolean;
  dictionary: KayaKoDictionary;
  onLocaleChange: (locale: Locale) => void;
  onViewChange: (view: ActiveRoleView) => void;
  onReset?: () => void;
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]';

export default function AppHeader({
  locale,
  activeView,
  hasUnreadBrief,
  dictionary,
  onLocaleChange,
  onViewChange,
  onReset,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 w-full border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <p className="text-lg font-bold tracking-tight text-[#0F766E] sm:text-xl">
            {dictionary.app.brandName}
          </p>
          <p className="hidden text-xs leading-snug text-slate-600 sm:block">
            {dictionary.app.tagline}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              aria-pressed={locale === 'en'}
              className={`min-h-[38px] rounded-full px-2.5 text-xs font-semibold transition-colors ${focusRing} ${
                locale === 'en'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('tl')}
              aria-pressed={locale === 'tl'}
              className={`min-h-[38px] rounded-full px-2.5 text-xs font-semibold transition-colors ${focusRing} ${
                locale === 'tl'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              TL
            </button>
          </div>

          <div
            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => onViewChange('patient')}
              aria-pressed={activeView === 'patient'}
              className={`min-h-[38px] rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3 ${focusRing} ${
                activeView === 'patient'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {locale === 'tl' ? 'Patient' : 'Patient'}
            </button>
            <button
              type="button"
              onClick={() => onViewChange('doctor')}
              aria-pressed={activeView === 'doctor'}
              className={`relative inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3 ${focusRing} ${
                activeView === 'doctor'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Doctor</span>
              {hasUnreadBrief && activeView === 'patient' && (
                <>
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{dictionary.app.newBriefBadge}</span>
                </>
              )}
            </button>
          </div>

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              title={dictionary.app.resetDemo}
              aria-label={dictionary.app.resetDemo}
              className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:gap-1 sm:px-2.5 ${focusRing}`}
            >
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span className="hidden sm:inline">{dictionary.app.resetDemo}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
