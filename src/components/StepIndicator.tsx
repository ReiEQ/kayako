'use client';

import type { KayaKoDictionary } from '@/i18n';

export interface StepIndicatorProps {
  currentStep: 1 | 2 | 3;
  canNavigateToStep?: (step: 1 | 2 | 3) => boolean;
  onStepSelect?: (step: 1 | 2 | 3) => void;
  dictionary: KayaKoDictionary;
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]';

export default function StepIndicator({
  currentStep,
  canNavigateToStep,
  onStepSelect,
  dictionary,
}: StepIndicatorProps) {
  const steps: Array<{ num: 1 | 2 | 3; label: string }> = [
    { num: 1, label: dictionary.steps.step1Label },
    { num: 2, label: dictionary.steps.step2Label },
    { num: 3, label: dictionary.steps.step3Label },
  ];

  return (
    <div className="w-full border-b border-slate-200 bg-white">
      <nav aria-label="Progress" className="mx-auto w-full max-w-2xl px-4 py-2.5">
        <ol className="grid grid-cols-3 gap-2">
          {steps.map(({ num, label }) => {
            const isActive = num === currentStep;
            const isCompleted = num < currentStep;
            const isAllowed = canNavigateToStep ? canNavigateToStep(num) : num <= currentStep;
            const isInteractive = Boolean(onStepSelect && isAllowed && !isActive);

            return (
              <li key={num}>
                <button
                  type="button"
                  disabled={!isInteractive}
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => {
                    if (isInteractive && onStepSelect) {
                      onStepSelect(num);
                    }
                  }}
                  className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-colors ${focusRing} ${
                    isActive
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : isCompleted
                        ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-teal-100/70'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600'
                  } ${!isInteractive && !isActive ? 'cursor-default' : ''}`}
                >
                  {isCompleted ? (
                    <svg
                      className="h-3.5 w-3.5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  ) : (
                    <span className="tabular-nums">{num}.</span>
                  )}
                  <span className="truncate">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
