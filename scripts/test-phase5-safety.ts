import assert from 'node:assert/strict';
import { PERSONA_PRESETS } from '../src/data/personas';
import { createDefaultConstraints } from '../src/lib/storage';
import { evaluateCarePlan, buildDoctorBrief, generateOfflineDoctorCard } from '../src/lib/feasibilityEngine';
import { openings, closings, sanitizePolishedDraft } from '../src/lib/doctorDraftSafety';
import { buildGoogleCalendarUrl, buildIcsContent } from '../src/lib/calendarExport';
import type { Locale } from '../src/types/kayako';

const carlo = PERSONA_PRESETS.find(p => p.id === 'persona_carlo')!;
const constraints = {
  ...createDefaultConstraints(),
  selectedChips: [...carlo.suggestedDemoChips],
  shiftHours: carlo.suggestedShiftHours!,
  weeklyBudgetRange: carlo.suggestedBudgetRange!,
  includeShiftHoursInNote: false,
  includeBudgetRangeInNote: false,
};
const assessments = evaluateCarePlan(carlo.carePlan.items, constraints).map(a =>
  a.itemName.includes('Metformin') ? { ...a, includeInDoctorNote: false } : a
);
for (const tone of ['en', 'tl'] as Locale[]) {
  const offline = generateOfflineDoctorCard({ patientLabel: 'Carlo', tone, assessments, constraints });
  const middle = offline.split('\n').slice(1, -1);
  const safe = [openings[tone][0], ...middle, closings[tone][0]].join('\n');
  assert.equal(sanitizePolishedDraft(safe, tone, offline), safe);
  assert.equal(sanitizePolishedDraft([openings[tone][0], ...middle, 'UNAPPROVED CONTENT', closings[tone][0]].join('\n'), tone, offline), null);
  assert.equal(sanitizePolishedDraft([openings[tone][0], ...middle.slice(1), closings[tone][0]].join('\n'), tone, offline), null);
  assert.equal(sanitizePolishedDraft(safe.replace(middle[0], 'Modified clinical question'), tone, offline), null);
  assert.equal(sanitizePolishedDraft(safe.replace(closings[tone][0], 'Approval'), tone, offline), null);
  const brief = buildDoctorBrief({ patientLabel: 'Carlo', cardTone: tone, patientMessageText: safe, assessments, constraints });
  assert.equal(brief.sharedConflicts.length, 2);
  assert.equal(brief.sharedBudgetRangeLabel, undefined);
  assert.equal(brief.sharedShiftHours, undefined);
  assert.ok(!JSON.stringify(brief).includes('Metformin'));
  for (const a of brief.sharedConflicts) {
    assert.equal(a.originalInstruction, carlo.carePlan.items.find(i => i.id === a.carePlanItemId)?.originalInstruction);
  }
}
console.log('PASS: bilingual approved-draft allowlist, added/modified/omitted content rejection, and private context isolation');

for (const title of ['Clinic follow-up', 'Lab appointment']) {
  const event = { title, dateIso: '2027-01-05', time24: '09:00', durationMinutes: 30 };
  const url = new URL(buildGoogleCalendarUrl(event));
  assert.equal(url.searchParams.get('ctz'), 'Asia/Manila');
  assert.equal(url.searchParams.get('dates'), '20270105T090000/20270105T093000');
  const ics = buildIcsContent(event);
  assert.ok(ics.includes('DTSTART;TZID=Asia/Manila:20270105T090000'));
  assert.ok(ics.includes('DTEND;TZID=Asia/Manila:20270105T093000'));
}
console.log('PASS: PHT calendar content for both supported appointment types');
