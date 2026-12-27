'use client';

import { useId, useState } from 'react';
import { FRICTION_CHIPS, WEEKLY_BUDGET_OPTIONS } from '@/data/personas';
import type { KayaKoDictionary } from '@/i18n';
import type {
  FrictionChipCategory,
  FrictionChipId,
  Locale,
  PatientConstraints,
  WeeklyBudgetRange,
} from '@/types/kayako';

export interface Step2DailyLifeProps {
  locale: Locale;
  dictionary: KayaKoDictionary;
  constraints: PatientConstraints;
  onChangeConstraints: (next: PatientConstraints) => void;
  onBack: () => void;
  onCheckFeasibility: () => void;
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]';

export default function Step2DailyLife({
  locale,
  dictionary,
  constraints,
  onChangeConstraints,
  onBack,
  onCheckFeasibility,
}: Step2DailyLifeProps) {
  const [openGroups, setOpenGroups] = useState<Record<FrictionChipCategory, boolean>>(() => ({
    work_schedule: true,
    budget_levers: true,
    travel_access: FRICTION_CHIPS.some(chip => chip.category === 'travel_access' && constraints.selectedChips.includes(chip.id)),
    home_caregiving: FRICTION_CHIPS.some(chip => chip.category === 'home_caregiving' && constraints.selectedChips.includes(chip.id)),
  }));

  const baseId = useId();
  const shiftStartId = `${baseId}-shift-start`;
  const shiftEndId = `${baseId}-shift-end`;
  const optionalNoteId = `${baseId}-optional-note`;

  const categories: Array<{ id: FrictionChipCategory; label: string }> = [
    { id: 'work_schedule', label: dictionary.step2.groupWorkSchedule },
    { id: 'budget_levers', label: dictionary.step2.groupBudgetLevers },
    { id: 'travel_access', label: dictionary.step2.groupTravelAccess },
    { id: 'home_caregiving', label: dictionary.step2.groupHomeCaregiving },
  ];

  const toggleGroup = (category: FrictionChipCategory) => {
    setOpenGroups((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  const toggleChip = (chipId: FrictionChipId) => {
    const exists = constraints.selectedChips.includes(chipId);
    const nextChips = exists
      ? constraints.selectedChips.filter((id) => id !== chipId)
      : [...constraints.selectedChips, chipId];

    onChangeConstraints({
      ...constraints,
      selectedChips: nextChips,
    });
  };

  const handleShiftToggle = () => {
    onChangeConstraints({
      ...constraints,
      shiftHours: {
        ...constraints.shiftHours,
        enabled: !constraints.shiftHours.enabled,
      },
    });
  };

  const handleBudgetSelect = (value: WeeklyBudgetRange) => {
    onChangeConstraints({
      ...constraints,
      weeklyBudgetRange: value,
      includeBudgetRangeInNote:
        value === 'prefer_not_to_share' ? false : constraints.includeBudgetRangeInNote,
    });
  };

  return (
    <section className="space-y-4 pb-24 sm:pb-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'tl' ? 'Ano ang nakakasagabal sa routine?' : 'What gets in the way?'}
        </h1>
        <p className="text-sm leading-6 text-[#475569]">{dictionary.step2.subheading}</p>
      </div>

      {/* Collapsible Friction Chip Accordions */}
      <div className="space-y-3">
        {categories.map(({ id, label }) => {
          const groupChips = FRICTION_CHIPS.filter((chip) => chip.category === id);
          const selectedCount = groupChips.filter((chip) =>
            constraints.selectedChips.includes(chip.id)
          ).length;
          const isOpen = openGroups[id];
          const panelId = `${baseId}-panel-${id}`;

          return (
            <div
              key={id}
              className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleGroup(id)}
                className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-slate-50 ${focusRing}`}
              >
                <span className="text-sm font-bold text-[#0F172A]">{label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span
                    className={`inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                      selectedCount > 0
                        ? 'bg-[#CCFBF1] text-[#0F766E]'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {selectedCount}
                  </span>
                  <svg
                    className={`h-4 w-4 ${isOpen ? 'text-[#0F766E]' : 'text-slate-500'}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {isOpen ? (
                      <path d="M5 12h14" />
                    ) : (
                      <>
                        <path d="M5 12h14" />
                        <path d="M12 5v14" />
                      </>
                    )}
                  </svg>
                </span>
              </button>

              {isOpen && (
                <div
                  id={panelId}
                  className="flex flex-wrap gap-2 border-t border-[#E2E8F0] px-4 py-3.5"
                >
                  {groupChips.map((chip) => {
                    const isSelected = constraints.selectedChips.includes(chip.id);
                    const chipLabel = locale === 'tl' ? chip.labelTl : chip.labelEn;

                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => toggleChip(chip.id)}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-left text-xs font-semibold transition-colors sm:text-sm ${focusRing} ${
                          isSelected
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:border-[#0F766E] hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                        }`}
                      >
                        {isSelected && (
                          <svg
                            className="h-3.5 w-3.5 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        )}
                        <span>{chipLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Optional Shift Hours & Weekly Comfort Spend */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-[#0F172A]">
              {dictionary.step2.shiftToggleLabel}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={constraints.shiftHours.enabled}
              aria-label={dictionary.step2.shiftToggleLabel}
              onClick={handleShiftToggle}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${focusRing} ${
                constraints.shiftHours.enabled
                  ? 'border-[#0F766E] bg-[#0F766E]'
                  : 'border-[#CBD5E1] bg-slate-200'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  constraints.shiftHours.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {constraints.shiftHours.enabled && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor={shiftStartId}
                    className="block text-xs font-medium text-[#475569]"
                  >
                    {dictionary.step2.shiftStartLabel}
                  </label>
                  <input
                    id={shiftStartId}
                    type="time"
                    value={constraints.shiftHours.startTime}
                    onChange={(event) =>
                      onChangeConstraints({
                        ...constraints,
                        shiftHours: {
                          ...constraints.shiftHours,
                          startTime: event.target.value,
                        },
                      })
                    }
                    className={`min-h-[44px] w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-sm text-[#0F172A] ${focusRing}`}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={shiftEndId}
                    className="block text-xs font-medium text-[#475569]"
                  >
                    {dictionary.step2.shiftEndLabel}
                  </label>
                  <input
                    id={shiftEndId}
                    type="time"
                    value={constraints.shiftHours.endTime}
                    onChange={(event) =>
                      onChangeConstraints({
                        ...constraints,
                        shiftHours: {
                          ...constraints.shiftHours,
                          endTime: event.target.value,
                        },
                      })
                    }
                    className={`min-h-[44px] w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-sm text-[#0F172A] ${focusRing}`}
                  />
                </div>
              </div>

              <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-[#0F766E]">
                <input
                  type="checkbox"
                  checked={constraints.includeShiftHoursInNote}
                  onChange={(event) =>
                    onChangeConstraints({
                      ...constraints,
                      includeShiftHoursInNote: event.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E] accent-[#0F766E]"
                />
                <span>{dictionary.step2.includeShiftInNote}</span>
              </label>
            </>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#0F172A]">
              {locale === 'tl'
                ? 'Magkano ang komportableng budget ngayong linggo?'
                : 'How much can you comfortably spend this week?'}
            </h2>
            <p className="text-xs leading-5 text-[#475569]">{dictionary.step2.budgetHelper}</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {WEEKLY_BUDGET_OPTIONS.map((option) => {
              const isSelected = constraints.weeklyBudgetRange === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleBudgetSelect(option.value)}
                  className={`min-h-[40px] rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                    isSelected
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:border-[#0F766E]'
                  }`}
                >
                  {locale === 'tl' ? option.labelTl : option.labelEn}
                </button>
              );
            })}
          </div>

          {constraints.weeklyBudgetRange !== 'prefer_not_to_share' && (
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-[#475569]">
              <input
                type="checkbox"
                checked={constraints.includeBudgetRangeInNote}
                onChange={(event) =>
                  onChangeConstraints({
                    ...constraints,
                    includeBudgetRangeInNote: event.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E] accent-[#0F766E]"
              />
              <span>{dictionary.step2.includeBudgetInNote}</span>
            </label>
          )}
        </div>
      </div>

      {/* Optional 1-line note */}
      <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        <label htmlFor={optionalNoteId} className="block text-sm font-bold text-[#0F172A]">
          {dictionary.step2.optionalNoteLabel}
        </label>
        <textarea
          id={optionalNoteId}
          rows={2}
          value={constraints.optionalNote}
          onChange={(event) =>
            onChangeConstraints({
              ...constraints,
              optionalNote: event.target.value,
            })
          }
          placeholder={dictionary.step2.optionalNotePlaceholder}
          className={`w-full resize-y rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] placeholder:text-slate-500 ${focusRing}`}
        />
      </div>

      {/* Sticky mobile bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[#E2E8F0] bg-white/95 px-4 py-3 backdrop-blur-xs sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className={`inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#334155] transition-colors hover:bg-slate-50 ${focusRing}`}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            <span>{dictionary.steps.backButton}</span>
          </button>

          <button
            type="button"
            onClick={onCheckFeasibility}
            className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 ${focusRing}`}
          >
            <span>{dictionary.step2.checkFeasibilityButton}</span>
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
