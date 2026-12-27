'use client';

import { useId, useState } from 'react';
import RedFlagBanner from './RedFlagBanner';
import { detectRedFlags } from '@/data/redFlags';
import { PERSONA_PRESETS } from '@/data/personas';
import type { KayaKoDictionary } from '@/i18n';
import type {
  CarePlan,
  CarePlanItem,
  CarePlanItemCategory,
  Locale,
  PersonaPreset,
} from '@/types/kayako';

export interface Step1CarePlanProps {
  locale: Locale;
  dictionary: KayaKoDictionary;
  carePlan: CarePlan | null;
  isExtracting?: boolean;
  extractionWarning?: string | null;
  usedFallback?: boolean;
  onSelectPersona: (preset: PersonaPreset) => void;
  onExtractText: (rawText: string) => void | Promise<void>;
  onExtractImage?: (file: File) => void | Promise<void>;
  onTrySampleErx?: () => void | Promise<void>;
  onUpdateItems: (items: CarePlanItem[]) => void;
  onContinue: () => void;
}

type InputTab = 'paste' | 'upload';

const CATEGORY_LABELS: Record<CarePlanItemCategory, { en: string; tl: string }> = {
  medication: { en: 'MED', tl: 'MED' },
  lab: { en: 'LAB', tl: 'LAB' },
  followup: { en: 'FOLLOW-UP', tl: 'FOLLOW-UP' },
  lifestyle: { en: 'LIFESTYLE', tl: 'LIFESTYLE' },
};

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]';

export default function Step1CarePlan({
  locale,
  dictionary,
  carePlan,
  isExtracting = false,
  extractionWarning = null,
  usedFallback = false,
  onSelectPersona,
  onExtractText,
  onExtractImage,
  onTrySampleErx,
  onUpdateItems,
  onContinue,
}: Step1CarePlanProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('paste');
  const [pasteText, setPasteText] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    category: CarePlanItemCategory;
    originalInstruction: string;
  } | null>(null);

  const pasteTabId = useId();
  const uploadTabId = useId();
  const pastePanelId = useId();
  const uploadPanelId = useId();
  const pasteTextareaId = useId();
  const fileInputId = useId();

  const items = carePlan?.items ?? [];
  const pasteRedFlags = detectRedFlags(pasteText).redFlagMatchedTerms.filter(term =>
    !carePlan?.redFlagMatchedTerms.includes(term));

  const handleStartEdit = (item: CarePlanItem) => {
    setEditingItemId(item.id);
    setEditDraft({
      name: item.name,
      category: item.category,
      originalInstruction: item.originalInstruction,
    });
  };

  const handleCancelEdit = () => {
    setEditingItemId(null);
    setEditDraft(null);
  };

  const handleSaveEdit = (itemId: string) => {
    if (!editDraft) {
      return;
    }

    const trimmedName = editDraft.name.trim();
    const trimmedInstruction = editDraft.originalInstruction.trim();
    if (!trimmedName || !trimmedInstruction) {
      return;
    }

    const updated = items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            name: trimmedName,
            category: editDraft.category,
            originalInstruction: trimmedInstruction,
          }
        : item
    );
    onUpdateItems(updated);
    setEditingItemId(null);
    setEditDraft(null);
  };

  const handleRemoveItem = (itemId: string) => {
    if (editingItemId === itemId) {
      handleCancelEdit();
    }
    onUpdateItems(items.filter((item) => item.id !== itemId));
  };

  const handleAddItem = () => {
    const newId = `item_${Date.now()}`;
    const newItem: CarePlanItem = {
      id: newId,
      category: 'medication',
      name: locale === 'tl' ? 'Bagong Item' : 'New Item',
      originalInstruction: '',
    };
    onUpdateItems([...items, newItem]);
    setEditingItemId(newId);
    setEditDraft({
      name: newItem.name,
      category: newItem.category,
      originalInstruction: '',
    });
  };

  const handlePasteSubmit = () => {
    const trimmed = pasteText.trim();
    if (!trimmed || isExtracting) {
      return;
    }
    void onExtractText(trimmed);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onExtractImage) {
      void onExtractImage(file);
    }
    event.target.value = '';
  };

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'tl' ? 'Suriin natin ang care plan mo.' : 'Let’s check your care plan.'}
        </h1>
        <p className="text-sm leading-6 text-[#475569]">{dictionary.step1.subheading}</p>
      </div>

      {/* Real product input tabs */}
      <div
        role="tablist"
        aria-label={dictionary.step1.heading}
        className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/80 p-1"
      >
        <button
          id={pasteTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === 'paste'}
          aria-controls={pastePanelId}
          onClick={() => setActiveTab('paste')}
          className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors ${focusRing} ${
            activeTab === 'paste'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          {dictionary.step1.tabPaste}
        </button>
        <button
          id={uploadTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === 'upload'}
          aria-controls={uploadPanelId}
          onClick={() => setActiveTab('upload')}
          className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold transition-colors ${focusRing} ${
            activeTab === 'upload'
              ? 'bg-white text-[#0F766E] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          {dictionary.step1.tabUpload}
        </button>
      </div>

      {/* Active input panel */}
      {activeTab === 'paste' ? (
        <div
          id={pastePanelId}
          role="tabpanel"
          aria-labelledby={pasteTabId}
          className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
        >
          <RedFlagBanner matchedTerms={pasteRedFlags} dictionary={dictionary} />
          <label htmlFor={pasteTextareaId} className="sr-only">
            {dictionary.step1.tabPaste}
          </label>
          <textarea
            id={pasteTextareaId}
            rows={4}
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            placeholder={dictionary.step1.pastePlaceholder}
            className={`w-full resize-y rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-sm leading-6 text-[#0F172A] placeholder:text-slate-500 ${focusRing}`}
          />
          <button
            type="button"
            disabled={!pasteText.trim() || isExtracting}
            onClick={handlePasteSubmit}
            className={`min-h-[44px] w-full rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${focusRing}`}
          >
            {isExtracting ? dictionary.step1.extractingLabel : dictionary.step1.pasteButton}
          </button>
        </div>
      ) : (
        <div
          id={uploadPanelId}
          role="tabpanel"
          aria-labelledby={uploadTabId}
          className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
        >
          <label
            htmlFor={fileInputId}
            className={`flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-6 text-center transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA] ${focusRing}`}
          >
            <svg
              className="h-6 w-6 text-[#0F766E]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" x2="12" y1="3" y2="15" />
            </svg>
            <span className="text-sm font-semibold text-[#0F172A]">
              {dictionary.step1.uploadLabel}
            </span>
            <span className="max-w-md text-xs leading-5 text-[#475569]">
              {dictionary.step1.uploadHelper}
            </span>
          </label>
          <input
            id={fileInputId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            disabled={isExtracting || !onExtractImage}
            className="sr-only"
          />

          {onTrySampleErx && (
            <button
              type="button"
              disabled={isExtracting}
              onClick={() => void onTrySampleErx()}
              className={`min-h-[44px] w-full rounded-xl border border-[#0F766E] bg-white px-4 py-2 text-sm font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
            >
              {dictionary.step1.sampleErxButton}
            </button>
          )}
        </div>
      )}

      {/* Subtle quick-try sample strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
        <span className="text-xs font-semibold text-[#475569]">
          {locale === 'tl' ? 'Subukan ang halimbawa:' : 'Quick try a sample:'}
        </span>
        {PERSONA_PRESETS.map((preset) => {
          const isSelected = carePlan?.source === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectPersona(preset)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                isSelected
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E]'
              }`}
            >
              {isSelected && (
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
              )}
              <span>{preset.name}</span>
            </button>
          );
        })}
        {onTrySampleErx && (
          <button
            type="button"
            disabled={isExtracting}
            aria-pressed={carePlan?.source === 'sample_erx'}
            onClick={() => void onTrySampleErx()}
            className={`inline-flex min-h-[38px] items-center rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${focusRing} ${
              carePlan?.source === 'sample_erx'
                ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E]'
            }`}
          >
            {locale === 'tl' ? 'Sample e-Rx' : 'Sample e-Rx'}
          </button>
        )}
      </div>

      {/* Extraction loading state */}
      {isExtracting && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4"
        >
          <p className="text-sm font-semibold text-[#0F766E]">{dictionary.step1.extractingLabel}</p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-teal-100">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-[#0F766E]" />
          </div>
        </div>
      )}

      {/* Unreadable image / extraction recovery banner */}
      {extractionWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400 bg-[#FFFBEB] p-4 text-sm text-amber-950"
        >
          <p className="font-semibold text-[#B45309]">{extractionWarning}</p>
        </div>
      )}

      {/* Offline fallback notice */}
      {usedFallback && !extractionWarning && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-[#475569]">
          {dictionary.step1.fallbackNotice}
        </div>
      )}

      {/* Editable extracted care plan items */}
      {carePlan && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              {dictionary.step1.reviewHeading} ({items.length})
            </h2>
            {carePlan.patientLabel && (
              <span className="rounded-full bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
                {carePlan.patientLabel}
              </span>
            )}
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-[#475569]">
              {locale === 'tl'
                ? 'Wala pang items. Pindutin ang “Dagdag Item” sa ibaba.'
                : 'No items yet. Tap “Add Item” below or pick a sample above.'}
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {items.map((item) => {
                const isEditing = editingItemId === item.id && editDraft !== null;

                return (
                  <li key={item.id} className="px-4 py-3">
                    {isEditing && editDraft ? (
                      <div className="space-y-2.5">
                        <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                          <input
                            type="text"
                            value={editDraft.name}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, name: event.target.value })
                            }
                            placeholder={locale === 'tl' ? 'Pangalan ng item' : 'Item name'}
                            aria-label={locale === 'tl' ? 'Pangalan ng item' : 'Item name'}
                            className={`min-h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] ${focusRing}`}
                          />
                          <select
                            value={editDraft.category}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                category: event.target.value as CarePlanItemCategory,
                              })
                            }
                            aria-label={locale === 'tl' ? 'Kategorya' : 'Category'}
                            className={`min-h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-sm text-[#0F172A] ${focusRing}`}
                          >
                            <option value="medication">MED</option>
                            <option value="lab">LAB</option>
                            <option value="followup">FOLLOW-UP</option>
                            <option value="lifestyle">LIFESTYLE</option>
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          value={editDraft.originalInstruction}
                          onChange={(event) =>
                            setEditDraft({
                              ...editDraft,
                              originalInstruction: event.target.value,
                            })
                          }
                          placeholder={
                            locale === 'tl'
                              ? 'Eksaktong tagubilin ng doktor'
                              : 'Exact clinician instruction'
                          }
                          aria-label={
                            locale === 'tl'
                              ? 'Eksaktong tagubilin ng doktor'
                              : 'Exact clinician instruction'
                          }
                          className={`w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] ${focusRing}`}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item.id)}
                            disabled={
                              !editDraft.name.trim() || !editDraft.originalInstruction.trim()
                            }
                            className={`min-h-[40px] rounded-lg bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 ${focusRing}`}
                          >
                            {locale === 'tl' ? 'I-save' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className={`min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-slate-50 ${focusRing}`}
                          >
                            {locale === 'tl' ? 'Kanselahin' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 shrink-0 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#0F766E]">
                          {CATEGORY_LABELS[item.category][locale]}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
                          <p className="mt-0.5 text-xs leading-5 text-[#475569]">
                            {item.originalInstruction}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            aria-label={`${locale === 'tl' ? 'I-edit ang' : 'Edit'} ${item.name}`}
                            className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F766E] ${focusRing}`}
                          >
                            <svg
                              className="h-4 w-4"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label={`${dictionary.step1.removeItemLabel}: ${item.name}`}
                            className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-[#BE123C] ${focusRing}`}
                          >
                            <svg
                              className="h-4 w-4"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M18 6 6 18" />
                              <path d="m6 6 12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-[#E2E8F0] p-3">
            <button
              type="button"
              onClick={handleAddItem}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA] ${focusRing}`}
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
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              <span>{dictionary.step1.addItemButton}</span>
            </button>
          </div>
        </div>
      )}

      {/* Primary CTA */}
      <button
        type="button"
        disabled={items.length === 0 || isExtracting || pasteRedFlags.length > 0}
        onClick={onContinue}
        className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        <span>{dictionary.step1.continueButton}</span>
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
    </section>
  );
}
