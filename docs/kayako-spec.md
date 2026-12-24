# KayaKo — Master Specification & AI Agent Context

> **Document Purpose:** Single source of truth for **Raye**, **Marco**, and all **AI coding agents** collaborating on **KayaKo** for **Christmas Hackathon ’26 for Healthcare (E-Konsulta Medical Clinic)**.  
> **Status:** Phase 0 — Locked Blueprint (Updated Dec 23, 2026)  
> **Idea Origin:** `M-07` **KayaKo** (Marco’s concept; ranked #1 in team medical-student sensing survey).

---

## 0. Mandatory Guardrails for All AI Agents (Read First)

Any AI agent (Antigravity, Cursor, Gemini, ChatGPT, Claude, etc.) assisting Raye or Marco **MUST** obey these rules:

1. **Target Organization Distinction:** We are building for **E-Konsulta Medical Clinic** (`ekonsultaclinic.ph`, a private Philippine online clinic). **Do NOT confuse** this with government **PhilHealth eKonsulta** (a separate government local-server system).
2. **100% Fictional / Synthetic Data Only (Internal Rule — Keep Out of UI Copy):** Never store, prompt, test, or hardcode real patient names, real prescriptions, or real health records anywhere in the repo, UI, screenshots, or API tests. However, **avoid using `"Fictional"`, `"Fictional Demo"`, `"Synthetic"`, or similar meta-labels in visible UI text, buttons, badges, or placeholders** so the app reads like a real, polished healthcare product.
3. **Strict Clinical Safety Boundary (Clinician-Assist Only):**
   - KayaKo **NEVER** diagnoses, prescribes, recommends specific substitute drug names/dosages, or tells a patient to skip, delay, or reschedule a medication or lab on their own.
   - KayaKo **ONLY** surfaces practical real-life conflicts against a doctor-approved care plan and drafts polite, editable questions/levers for the **clinician to review and approve**.
   - Original clinician instructions must **always** remain visible verbatim alongside every conflict card.
4. **Anti-*Hiya* Privacy Guarantee:**
   - Never ask intrusive income/salary questions.
   - Every detected conflict/barrier has an explicit `includeInDoctorNote` checkbox (and optional weekly comfort-spend defaults to `"Prefer not to share"`).
   - Anything unchecked by the patient **MUST NOT** be included in the editable Doctor Discussion Card or transmitted to the Doctor View.
5. **Contract & Scope Discipline:**
   - Do **not** silently rename fields in `src/types/kayako.ts`, change the `localStorage` key (`kayako_session_v1`), or build out-of-scope features.
   - Keep code straightforward, modular, and readable for BSCS sophomores. Explain unfamiliar Next.js/TypeScript/React/Gemini constructs before introducing them.
   - Respect the **Phase Plan (Section 10)**: build and verify one phase at a time; do not start writing app code before official hackathon building opens (**Dec 23, 2026, 8:30 PM PHT**).

---

## 1. Hackathon Context, Clock & Rubric

- **Event:** Christmas Hackathon ’26 for Healthcare (`https://hackathon.ekonsultaclinic.ph/`)
- **Organizer:** E-Konsulta Medical Clinic
- **Team (Duo):** Raye & Marco (UPLB BS Computer Science sophomores)
- **Key Deadlines (All PHT / UTC+8):**
  - **Dec 23, 8:00–8:30 PM:** Kickoff on Google Meet (2-minute pitch + 1 optional slide)
  - **Dec 23, 8:30 PM:** Building & `/submit` portal open
  - **Dec 28, 9:00 AM:** Hard Submission Cutoff (live prototype URL, public **MIT-licensed** GitHub repo, product description, Presentation PDF ≤ 50 MB, optional demo video/screenshots)
  - **Dec 29, 9:00 AM:** Live Demo Day (5-min presentation: 1m problem, 3m live walkthrough of 1 core task with fictional data, 1m impact & next steps + 2m Q&A)
- **Judging Criteria (Judges: César, Jasper, Dr. Godino):**
  - **40% Impact** — Solves a real need for patients or clinicians
  - **30% Creativity & Innovation** — Originality of approach
  - **30% Feasibility** — Potential to grow into a sustainable healthcare solution
- **E-Konsulta Design Philosophies (Align Every Decision Here):**
  1. *Easy to reach beats advanced.*
  2. *The provider carries the technology, not the patient* → **zero-download mobile-first web app / PWA** for patients.
  3. *Real doctors, real empathy — not AI bots* → strictly clinician-assist; never rebuild E-Konsulta’s existing booking site, Doctor Portal, Patient Portal, or donation page.

---

## 2. Product Concept & Scope Lock

### Core Concept
- **Product Name:** **KayaKo** — *Healthcare Plan Feasibility Assistant*
- **Tagline:** Turning *"I understand the plan"* into *"I can actually follow it."*
- **Target Moment:** The 5-minute window **right after an online consultation**. A working Filipino patient hangs up, reads their doctor’s care plan (meds, labs, storage, follow-up), and quietly realizes it clashes with their real life (night shift, no fixed meals, tight weekly budget, no weekday leave, no refrigerator, caregiving). Out of *hiya* (embarrassment), they say *"opo, Doc"* and silently drop off. KayaKo turns those unspoken barriers into a clear conflict map and a polite, patient-approved question card back to their doctor.

### Locked MVP Scope (Strictly IN)
1. **Mobile-First 3-Step Patient Flow + Top `[Patient View | Doctor View]` Switcher**
2. **Full Bilingual UI Toggle (`EN` ↔ `FIL-Taglish`)** + **1-Tap Doctor Card Tone Toggle** (`Polite Taglish` ↔ `English`)
3. **3 Care-Plan Input Methods (Step 1):**
   - **2 Pre-loaded Fictional PH Personas:** **Carlo** (29, BPO night-shift worker — *primary Demo Day story*) and **Nanay Rosa** (58, market vendor/caregiver — *no fridge, branded meds, far from lab*).
   - **Paste / Type Custom Care Plan Text** (parsed via Gemini JSON schema).
   - **Optional Digital e-Rx / Discharge Screenshot Upload** (Gemini Vision scoped to **printed/digital text**, NOT cursive handwriting) + **1-click `"Try Sample Fictional e-Rx Image"`** demo button.
   - **Quick Review / Confirm Extracted Items Card** so the patient always sees and can edit extracted items before running the feasibility check.
4. **Anti-*Hiya* Constraint Capture (Step 2):**
   - Neutral **Friction Chips** across 4 everyday PH groups (*Work & Schedule*, *Action-Specific Budget Levers*, *Travel & Access*, *Home & Caregiving*).
   - **Optional Shift Hours** (e.g., `10:00 PM – 6:00 AM`).
   - **Optional Weekly Comfort-Spend Range** (defaulting to **`Prefer not to share`** — zero income questions).
   - Optional short Taglish/English note.
5. **Hybrid Transparent Feasibility Engine:**
   - **Deterministic Rule & Schedule Engine (Primary):** Pure TypeScript rules transparently flag core conflicts with explicit `"Rule Check"` tags and exact clinical levers.
   - **Gemini AI Layer (Server-Side):** Structured JSON extraction (text/image), clearly labeled `"AI Consideration — verify with doctor"` nuanced edge-case spotting, and polite Taglish/English Doctor Discussion Card drafting.
   - **100% Offline Template Fallback:** If Gemini API fails, times out, or has no key, deterministic rules + curated Taglish/English templates keep the entire app working seamlessly.
6. **Patient Output — Lean Core (Step 3):**
   - Feasibility summary pill (`Fits Routine` / `Schedule Clash` / `Cost or Access Barrier`).
   - Per-item Conflict Cards with verbatim original instruction, transparent reason tag, and **`Include in Doctor Note`** checkbox.
   - Editable Doctor Discussion Card (only checked barriers included) with `Polite Taglish` / `English` toggle, **`Copy for Messenger / SMS`**, and **`Send to E-Konsulta Doctor View`**.
   - Closed-loop **"Clinician-Approved Update Received"** card once the doctor replies, including downloadable **`.ics`** and **`+ Google Calendar`** quick-add buttons strictly for a **doctor-confirmed follow-up date or lab window** (never AI-altered medication doses).
7. **Lightweight Doctor View (30-Second Clinician Brief + Quick Reply):**
   - `"Patient-Approved Share Only"` banner (unchecked barriers never leak).
   - Scannable item-by-item brief pairing original instruction ↔ shared barrier ↔ patient question + surfaced **Doctor Levers**.
   - Clinician-controlled quick action chips + editable doctor reply note + **doctor-confirmed follow-up / lab date & time** (`suggestedCalendarEvent`, never auto-prescribing drug swaps) → **`Send Clinician-Approved Reply`** loops back to Patient View.
8. **Built-in Safety Guardrails:**
   - Persistent clinical boundary notice (*"Do not stop or change medications without your doctor’s approval"*).
   - **Red-Flag Emergency Safeguard Banner** if pasted text/notes mention emergency symptoms.
   - Clean top safety notice (*"Clinician-Assist Tool • Does not alter medical advice"*).

### Strictly OUT of Scope (Do NOT Build)
- ❌ No 24-hour visual timeline / calendar grid UI *(Lean Core keeps mobile UX crisp)*
- ❌ No live public transit routing APIs or live pharmacy stock/price scraping
- ❌ No handwritten/cursive prescription OCR guarantees
- ❌ No AI drug substitutions or dosage-change suggestions (in Patient View or Doctor View)
- ❌ No user accounts, login/auth, EHR integrations, or external databases (`localStorage` syncs Patient ↔ Doctor views cleanly)

---

## 3. Tech Stack & Canonical Project Structure

- **UI Design & Wireframing:** **Figma** (lightweight 4-screen mobile `375px` wireframes + `#0F766E` teal/emerald design tokens created in Phase `2A-0` before writing UI code)
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **AI SDK:** Official Google Gen AI TypeScript SDK (`@google/genai`) called **exclusively** inside Next.js server-side Route Handlers (`src/app/api/*`) using `process.env.GEMINI_API_KEY` (never `NEXT_PUBLIC_*`).
- **Persistence:** Browser `localStorage` under single versioned key `kayako_session_v1` + React Context/hooks.
- **Hosting & Repo:** Public GitHub repository (**MIT License**) auto-deployed to **Vercel**.

### Canonical Directory Layout & Duo Track Ownership
To avoid merge conflicts between Raye and Marco (and their respective AI agents), follow this exact file ownership split:

```text
kayako/
├── LICENSE                             # MIT License (required by hackathon)
├── README.md                           # [Marco] Overview, screenshots, setup, safety notes
├── docs/
│   └── kayako-spec.md                  # This spec file
├── scripts/
│   └── test-engine.ts                  # [Raye] Automated deterministic engine verification tests
├── public/
│   ├── manifest.json                   # [Raye] Minimal PWA manifest
│   └── samples/
│       └── fictional-erx-sample.png    # [Marco] Clean synthetic digital e-Rx image for Vision demo
└── src/
    ├── types/
    │   └── kayako.ts                   # [SHARED CONTRACT — Lock in Phase 1A, edit only by agreement]
    ├── data/
    │   ├── personas.ts                 # [Marco] Carlo & Nanay Rosa synthetic plans + chip metadata
    │   └── redFlags.ts                 # [Marco] EN + FIL/Taglish emergency symptom patterns
    ├── lib/
    │   ├── feasibilityEngine.ts        # [Raye] Deterministic conflict rules + offline card templates
    │   ├── calendarExport.ts           # [Raye — Phase 3A] Pure .ics & Google Calendar URL builder (doctor-confirmed follow-up/lab only)
    │   ├── gemini.ts                   # [Raye — Phase 4A Sync] Shared server-side @google/genai client & schema helpers
    │   └── storage.ts                  # [Raye — Phase 1A] SSR-safe localStorage read/write/reset helpers
    ├── i18n/
    │   ├── index.ts                    # [SHARED CONTRACT — Lock keys in Phase 1A] Locale helper & dictionary type
    │   ├── en.ts                       # [Marco — Phase 1B] Complete English UI strings
    │   └── tl.ts                       # [Marco — Phase 1B] Complete Filipino/Taglish UI strings
    ├── components/
    │   ├── AppHeader.tsx               # [Raye] Branding, EN/TL toggle, Demo badge, Role switcher
    │   ├── RedFlagBanner.tsx           # [Raye] Urgent symptom warning callout
    │   ├── StepIndicator.tsx           # [Raye] 3-step patient progress bar
    │   ├── Step1CarePlan.tsx           # [Raye] Persona cards, Paste Text, e-Rx upload, Confirm Items
    │   ├── Step2DailyLife.tsx          # [Raye] Friction chips, Budget levers, Shift & Budget optional inputs
    │   ├── Step3Results.tsx            # [Marco] Conflict Cards, Privacy toggles, Editable Doctor Card
    │   ├── ClinicianReplyCard.tsx      # [Raye] Closed-loop "Clinician-Approved Update Received" card
    │   └── DoctorView.tsx              # [Marco] 30-Second Clinician Brief + Quick Clinician Reply
    └── app/
        ├── layout.tsx                  # [Marco] Root layout, fonts, metadata, mobile-first styling
        ├── globals.css                 # [Marco] KayaKo teal/emerald design tokens & base styling
        ├── page.tsx                    # [Raye] Main KayaKo shell coordinating Patient & Doctor views
        └── api/
            ├── extract/route.ts        # [Raye] POST: text or digital e-Rx image -> CarePlanItem[]
            └── draft-card/route.ts     # [Marco] POST: optional AI edge-cases + Taglish/EN card polish
```

---

## 4. Canonical TypeScript Data Contracts (`src/types/kayako.ts`)

Both tracks **MUST** program strictly against these exact types and field names:

```ts
export type Locale = 'en' | 'tl';
export type ActiveRoleView = 'patient' | 'doctor';
export type CarePlanSource = 'persona_carlo' | 'persona_rosa' | 'pasted_text' | 'erx_image' | 'sample_erx';
export type CarePlanItemCategory = 'medication' | 'lab' | 'followup' | 'lifestyle';
export type MedicationCourseType = 'short_course_antibiotic' | 'maintenance' | 'as_needed' | 'na';

export interface CarePlanItem {
  id: string;
  category: CarePlanItemCategory;
  name: string;                        // Short display name (e.g., "Metformin 500mg")
  originalInstruction: string;         // Verbatim clinician instruction (MUST always be preserved)
  frequencyPerDay?: number;            // e.g., 1, 2, 3
  requiresMeals?: boolean;             // "with meals" / "after meals"
  requiresFasting?: boolean;           // "fasting 8-12 hours"
  weekdayMorningOnly?: boolean;        // Lab/clinic windows typically requiring weekday AM visit
  requiresRefrigeration?: boolean;     // Insulin, reconstituted syrups (2-8°C)
  isBrandedOrHighCost?: boolean;       // Branded med or multi-panel lab likely to strain budget
  courseType?: MedicationCourseType;   // Relevant for "tingi / weekly buying" check
  inPersonVisitRequired?: boolean;     // Follow-up or procedure requiring travel
}

export interface CarePlan {
  id: string;
  source: CarePlanSource;
  patientLabel: string;                // Fictional display label, e.g., "Carlo (Fictional Demo)"
  diagnosisSummary?: string;           // Optional brief context, e.g., "Post-Consult Follow-Up Plan"
  rawInputText?: string;               // Original pasted text if provided
  items: CarePlanItem[];
  redFlagDetected: boolean;
  redFlagMatchedTerms: string[];
}

export type FrictionChipCategory =
  | 'work_schedule'
  | 'budget_levers'
  | 'travel_access'
  | 'home_caregiving';

export type FrictionChipId =
  // Work & Schedule
  | 'night_shift'
  | 'no_fixed_meals'
  | 'no_weekday_leave'
  // Action-Specific Budget Levers
  | 'prefer_generic'
  | 'space_out_labs'
  | 'buy_weekly_tingi'
  | 'need_public_philhealth_lab'
  | 'limit_repeat_visit_fees'
  // Travel & Access
  | 'far_from_clinic_lab'
  | 'hard_weekday_commute'
  // Home & Caregiving
  | 'no_fridge'
  | 'caregiving_duties'
  | 'hard_to_remember_midshift';

export type WeeklyBudgetRange =
  | 'prefer_not_to_share'
  | 'under_500'
  | '500_to_1500'
  | '1500_to_3000'
  | 'over_3000';

export interface ShiftHours {
  enabled: boolean;
  startTime: string;                   // 24h "HH:MM", e.g., "22:00"
  endTime: string;                     // 24h "HH:MM", e.g., "06:00"
}

export interface PatientConstraints {
  selectedChips: FrictionChipId[];
  shiftHours: ShiftHours;
  weeklyBudgetRange: WeeklyBudgetRange; // Defaults to 'prefer_not_to_share'
  includeShiftHoursInNote: boolean;     // Privacy checkbox for exact shift times
  includeBudgetRangeInNote: boolean;    // Privacy checkbox for peso range (default false)
  optionalNote: string;                 // Optional 1-line patient note (EN/Taglish)
}

export type ConflictSeverity = 'fits' | 'schedule_clash' | 'cost_access_barrier';
export type ConflictSource = 'rule_engine' | 'ai_consideration';

export interface ConflictAssessment {
  id: string;
  carePlanItemId: string;
  itemName: string;
  originalInstruction: string;         // Preserved verbatim
  severity: ConflictSeverity;
  source: ConflictSource;              // 'rule_engine' vs 'ai_consideration'
  matchedRuleIds: string[];            // e.g., ['RULE_01_SHIFT_MEAL_CLASH']
  triggeredChips: FrictionChipId[];
  reasonEn: string;
  reasonTl: string;
  doctorLeverEn?: string;              // Concrete clinician lever surfaced in Doctor View
  doctorLeverTl?: string;
  draftQuestionEn?: string;            // Polite patient question for this conflict
  draftQuestionTl?: string;
  includeInDoctorNote: boolean;        // Per-barrier privacy checkbox (default true for conflicts)
}

export interface DoctorBrief {
  briefId: string;
  patientLabel: string;
  sentAtIso: string;
  cardTone: Locale;                    // 'tl' (Polite Taglish) or 'en' (English)
  patientMessageText: string;          // Final patient-edited discussion card
  sharedConflicts: ConflictAssessment[]; // STRICTLY filtered to includeInDoctorNote === true
  surfacedDoctorLevers: string[];      // Deduplicated clinician levers from shared conflicts/chips
  sharedShiftHours?: string;           // Included ONLY if shiftHours.enabled && includeShiftHoursInNote
  sharedBudgetRangeLabel?: string;     // Included ONLY if range !== 'prefer_not_to_share' && includeBudgetRangeInNote
  totalItemsCount: number;
  fitsCount: number;
}

export type ClinicianActionChipId =
  | 'discuss_simplified_dosing'
  | 'prioritize_urgent_lab'
  | 'offer_generic_option'
  | 'suggest_public_philhealth_lab'
  | 'clarify_tingi_refill_plan'
  | 'review_storage_safe_option'
  | 'schedule_quick_followup';

export interface ClinicianReply {
  repliedAtIso: string;
  selectedActionChips: ClinicianActionChipId[];
  doctorNote: string;
  /** Committed core feature (Phase 3A): doctor-confirmed follow-up / lab event for .ics / Google Calendar export (never AI-altered med doses). */
  suggestedCalendarEvent?: {
    title: string;
    dateIso: string;      // "YYYY-MM-DD"
    time24?: string;      // Optional "HH:MM"
    durationMinutes?: number;
    locationOrNote?: string;
  };
}

export interface KayaKoSessionState {
  version: 1;
  locale: Locale;
  activeView: ActiveRoleView;
  currentStep: 1 | 2 | 3;
  carePlan: CarePlan | null;
  constraints: PatientConstraints;
  assessments: ConflictAssessment[];
  cardTone: Locale;
  editedDoctorCardText: string;
  sentBrief: DoctorBrief | null;
  clinicianReply: ClinicianReply | null;
}
```

- **`localStorage` Key:** `kayako_session_v1`
- **Privacy Filter Rule:** When constructing `DoctorBrief`, **always** run:
  - `sharedConflicts = assessments.filter((a) => a.severity !== 'fits' && a.includeInDoctorNote)`
  - Omit `sharedShiftHours` unless `constraints.shiftHours.enabled && constraints.includeShiftHoursInNote`
  - Omit `sharedBudgetRangeLabel` unless `constraints.weeklyBudgetRange !== 'prefer_not_to_share' && constraints.includeBudgetRangeInNote`

---

## 5. Deterministic Feasibility Engine Rules (`src/lib/feasibilityEngine.ts`)

Every care-plan item is evaluated deterministically against `PatientConstraints`. Items that trigger **zero** rules receive `severity: 'fits'` (`Fits Routine — Safe to Follow as Prescribed`).

| Rule ID | Trigger Condition (Plan Item × Patient Constraint) | Severity | Transparent Reason (`EN`) | Surfaced Doctor Lever |
|---|---|---|---|---|
| **`RULE_01_SHIFT_MEALS`** | `item.category === 'medication'` AND (`frequencyPerDay >= 3` OR `requiresMeals`) AND (`night_shift` OR `no_fixed_meals` OR shift hours overlap overnight `20:00–06:00`) | `schedule_clash` | Dosing frequency / meal timing clashes with shift hours or irregular meal breaks. | *Review simplified dosing schedule (e.g., fewer daily doses if clinically appropriate)* |
| **`RULE_02_MIDSHIFT_FORGET`** | `item.category === 'medication'` AND `frequencyPerDay >= 2` AND `hard_to_remember_midshift` | `schedule_clash` | Multiple daily doses are easy to miss during busy work/caregiving hours. | *Align dose timing to reliable daily anchors or simplify regimen* |
| **`RULE_03_WEEKDAY_LAB`** | `item.category === 'lab'` AND (`requiresFasting` OR `weekdayMorningOnly`) AND (`no_weekday_leave` OR `hard_weekday_commute` OR `night_shift`) | `schedule_clash` | Fasting / weekday morning lab window conflicts with work shift or inability to take weekday leave. | *Confirm weekend/afternoon lab options or adjust timing window* |
| **`RULE_04_NO_FRIDGE`** | `item.requiresRefrigeration === true` AND `no_fridge` | `cost_access_barrier` | Requires cold storage (2–8°C), but patient has no refrigerator at home. | *Confirm safe room-temp storage limits or alternative formulation* |
| **`RULE_05_GENERIC_LEVER`** | `item.category === 'medication'` AND (`prefer_generic` OR (`isBrandedOrHighCost` AND `weeklyBudgetRange === 'under_500'`)) | `cost_access_barrier` | Medication cost may be difficult; patient prefers generic or lower-cost options. | *Review generic / formulary equivalent if medically appropriate* |
| **`RULE_06_TINGI_COURSE`** | `item.category === 'medication'` AND (`courseType === 'short_course_antibiotic'` OR `courseType === 'maintenance'`) AND `buy_weekly_tingi` | `cost_access_barrier` | Buying per piece/weekly (*tingi*) risks interrupting a full-course or daily regimen. | *Clarify completion priority & practical refill / pack sizing* |
| **`RULE_07_SPACE_LABS`** | `item.category === 'lab'` AND (`space_out_labs` OR (count of lab items ≥ 2 AND `weeklyBudgetRange` in `['under_500', '500_to_1500']`)) | `cost_access_barrier` | Multiple diagnostic labs may exceed comfortable weekly budget if done all at once. | *Prioritize which lab test is most urgent first vs. deferrable* |
| **`RULE_08_PUBLIC_LAB`** | `item.category === 'lab'` AND (`need_public_philhealth_lab` OR `far_from_clinic_lab`) | `cost_access_barrier` | Distance or lab cost makes private standalone labs hard to access. | *Point to RHU / barangay / PhilHealth Konsulta / lower-cost lab options* |
| **`RULE_09_FOLLOWUP_TRAVEL`** | (`item.category === 'followup'` OR `item.inPersonVisitRequired`) AND (`limit_repeat_visit_fees` OR `far_from_clinic_lab` OR `caregiving_duties` OR `no_weekday_leave`) | `cost_access_barrier` | In-person follow-up creates transport, fee, leave, or caregiving barriers. | *Consolidate visits or switch to a brief online E-Konsulta check-in* |
| **`RULE_10_LIFESTYLE_SHIFT`** | `item.category === 'lifestyle'` AND (`night_shift` OR `caregiving_duties`) AND (instruction mentions "morning", "sleep early", or fixed daytime routine) | `schedule_clash` | Daytime lifestyle target conflicts with night-shift sleep or caregiving schedule. | *Adapt lifestyle goal to fit patient's actual awake window* |

### Red-Flag Emergency Detector (`src/data/redFlags.ts`)
Runs immediately on any pasted care-plan text or optional patient note (case-insensitive substring/phrase match):
- **English:** `chest pain`, `difficulty breathing`, `shortness of breath`, `trouble breathing`, `fainting`, `passed out`, `uncontrolled bleeding`, `coughing blood`, `vomiting blood`, `severe allergic`, `throat swelling`, `face swelling`, `seizure`, `suicidal`, `want to end my life`
- **Filipino / Taglish:** `pananakit ng dibdib`, `masakit ang dibdib`, `hirap huminga`, `nahihirapang huminga`, `nahimatay`, `nawalan ng malay`, `matinding pagdurugo`, `sumusuka ng dugo`, `pamamaga ng mukha`, `pamamaga ng lalamunan`, `kombulsyon`
- **Behavior when triggered:** Displays a high-visibility red **`RedFlagBanner`** at the top: *"Urgent Symptom Alert — KayaKo is only for planning routine care, not emergencies. If you or someone else is experiencing these symptoms right now, please seek immediate emergency medical care (ER / 911 / nearest hospital)."*

---

## 6. Server-Side Gemini API Contracts

> **Security Rule:** Call `@google/genai` strictly inside `src/app/api/*`. Read `process.env.GEMINI_API_KEY`. Never expose keys in client components. Set a strict request timeout (e.g., `12s`) and always return clean JSON with `usedFallback: boolean`.

### Endpoint 1: `POST /api/extract`
Parses pasted care-plan text OR a digital e-Rx image into structured `CarePlanItem[]`.
- **Request Body (`application/json`):**
  ```json
  {
    "mode": "text" | "image",
    "text": "Optional pasted care plan text...",
    "imageBase64": "Optional base64 string (no data: prefix)",
    "imageMimeType": "image/png" | "image/jpeg" | "image/webp"
  }
  ```
- **Model & Prompt Rules:**
  - Use a fast multimodal Gemini model (`gemini-2.5-flash` or current fast Flash model available on the user's AI Studio key) with `responseMimeType: "application/json"` and strict `responseSchema`.
  - Instruct the model: extract **only** items explicitly stated in the text/image; preserve each `originalInstruction` verbatim; **never invent** dosages or medical advice; if an image is unreadable or handwritten cursive, return `unreadableWarning: true`.
- **Response (`200 OK`):**
  ```json
  {
    "items": [ /* CarePlanItem[] */ ],
    "redFlagDetected": false,
    "redFlagMatchedTerms": [],
    "unreadableWarning": false,
    "usedFallback": false
  }
  ```
- **Fallback Behavior (when API fails or key missing):** For `mode: "text"`, split lines/bullets into basic `CarePlanItem[]` via keyword heuristics (`mg`/`tablet`/`capsule` → `medication`, `lab`/`FBS`/`CBC`/`X-ray` → `lab`, `follow-up`/`balik` → `followup`, else `lifestyle`) and return `usedFallback: true`. For `mode: "image"`, return a helpful notice prompting the user to paste text or use the pre-loaded sample e-Rx parsed preset.

### Endpoint 2: `POST /api/draft-card`
Optionally spots nuanced edge-case conflicts from custom free-text instructions AND polishes the polite Taglish/English Doctor Discussion Card.
- **Request Body (`application/json`):**
  ```json
  {
    "locale": "tl" | "en",
    "patientLabel": "Carlo (Fictional Demo)",
    "carePlanItems": [ /* CarePlanItem[] */ ],
    "sharedConflicts": [ /* ConflictAssessment[] where includeInDoctorNote === true */ ],
    "optionalNote": "Optional patient note",
    "sharedShiftHours": "10:00 PM – 6:00 AM (optional)",
    "sharedBudgetRangeLabel": "Optional or omitted if unchecked"
  }
  ```
- **Safety System Prompt Rules:**
  - Draft a warm, respectful, non-apologetic message to an E-Konsulta doctor asking practical feasibility questions.
  - **NEVER** tell the patient to change doses, skip labs, or switch to a named drug.
  - Only reference items in `sharedConflicts` (strict privacy preservation!).
  - Optional `aiEdgeCases` array (max 2 items) ONLY for genuine real-life barriers not already covered by `rule_engine`, always tagged `source: "ai_consideration"`.
- **Response (`200 OK`):**
  ```json
  {
    "draftTextEn": "Hi Doc! I reviewed my care plan...",
    "draftTextTl": "Hi Doc! Nabasa ko po yung care plan ko...",
    "aiEdgeCases": [ /* Optional additional ConflictAssessment[] with source: 'ai_consideration' */ ],
    "usedFallback": false
  }
  ```
- **Fallback Behavior:** Seamlessly returns Phase 1’s deterministic template-generated `draftTextEn` and `draftTextTl` with `aiEdgeCases: []` and `usedFallback: true`.

---

## 7. Pre-Loaded Fictional Demo Scenarios (Synthetic Data Pack)

> All names, scenarios, and plans below are **100% fictional** for hackathon demonstration.

### Persona 1 (Primary Demo Day Story): **Carlo (29, BPO Night-Shift Worker)**
- **Scenario Context:** Post-consult outpatient plan for newly monitored blood sugar & mild reflux.
- **Pre-loaded Care Plan Items (`4 items`):**
  1. **Daily Oral Med (Fits Routine):** `"Take Losartan 50mg once daily at a consistent time you are awake."` (`medication`, `frequencyPerDay: 1`, `courseType: 'maintenance'`) → Expected badge: **`Fits Routine`** (green) unless `prefer_generic` / `buy_weekly_tingi` is selected!
  2. **Meal-Timed 3x/Day Med (Schedule Clash):** `"Take Metformin 500mg 3 times a day with meals (breakfast, lunch, dinner)."` (`medication`, `frequencyPerDay: 3`, `requiresMeals: true`, `courseType: 'maintenance'`) → Clashes with `night_shift` + `no_fixed_meals` (`RULE_01_SHIFT_MEALS`).
  3. **Fasting Weekday Lab (Schedule + Cost Clash):** `"Complete Fasting Blood Sugar (FBS) and Lipid Profile (fast 10 hours) on a weekday morning before your next visit."` (`lab`, `requiresFasting: true`, `weekdayMorningOnly: true`, `isBrandedOrHighCost: true`) → Clashes with `no_weekday_leave` / `night_shift` (`RULE_03_WEEKDAY_LAB`) and `space_out_labs` (`RULE_07_SPACE_LABS`).
  4. **In-Person 2-Week Follow-Up (Access/Budget Clash):** `"Return for a face-to-face clinic follow-up in 2 weeks with lab results."` (`followup`, `inPersonVisitRequired: true`) → Clashes with `no_weekday_leave` / `limit_repeat_visit_fees` (`RULE_09_FOLLOWUP_TRAVEL`).
- **Demo Day Clicks:** Tap `Night shift`, `No fixed meal breaks`, `Can't take weekday leave`, `Need to space out or prioritize lab tests` + optional shift `22:00 – 06:00` + weekly comfort spend `₱500 – ₱1,500 / week` (keep peso range **unchecked** to demo privacy control!).
- **Sample Polite Taglish Output (Preview):**
  > *"Hi Doc! Nabasa at naintindihan ko po ang care plan ko, pero may ilang praktikal na tanong lang po sana ako para masiguro kong masusunod ko ito nang maayos:*  
  > *• Para po sa Metformin 500mg (3x/day with meals): night shift po ako (10 PM–6 AM) at walang fixed na oras ng kain—pwede po bang itanong kung may mas angkop na schedule o mas kaunting inom kada araw kung safe naman po?*  
  > *• Para po sa Fasting Blood Sugar & Lipid Profile: mahirap po akong makapag-leave sa weekdays at kailangan ko pong i-budget ang gastos—alin po ang pinaka-urgent unahin at pwede po ba itong gawin ng weekend?*  
  > *• Para po sa follow-up: pwede po bang online E-Konsulta check-in muna bago ang in-person visit?*  
  > *Hindi po ako magbabago ng gamot hangga't wala pong go-signal ninyo. Salamat po, Doc!"*

### Persona 2 (Contrasting PH Reality): **Nanay Rosa (58, Market Vendor & Caregiver)**
- **Scenario Context:** Post-consult diabetes & infection follow-up plan highlighting **cold-chain storage** and **cost/access barriers**.
- **Pre-loaded Care Plan Items (`4 items`):**
  1. **Refrigerated Med (Storage Clash):** `"Store unopened Insulin Glargine pen in refrigerator (2–8°C); inject once nightly."` (`medication`, `frequencyPerDay: 1`, `requiresRefrigeration: true`, `isBrandedOrHighCost: true`, `courseType: 'maintenance'`) → Clashes with `no_fridge` (`RULE_04_NO_FRIDGE`) & `prefer_generic` (`RULE_05_GENERIC_LEVER`).
  2. **7-Day Antibiotic Course (*Tingi* Risk):** `"Take Co-Amoxiclav 625mg twice daily for 7 full days without skipping."` (`medication`, `frequencyPerDay: 2`, `isBrandedOrHighCost: true`, `courseType: 'short_course_antibiotic'`) → Clashes with `buy_weekly_tingi` (`RULE_06_TINGI_COURSE`) & `prefer_generic` (`RULE_05_GENERIC_LEVER`).
  3. **3 Diagnostic Labs (Cost + Public Lab Lever):** `"Complete HbA1c, Urinalysis, and Serum Creatinine this week."` (`lab`, `weekdayMorningOnly: true`, `isBrandedOrHighCost: true`) → Clashes with `space_out_labs` (`RULE_07_SPACE_LABS`) & `need_public_philhealth_lab` / `far_from_clinic_lab` (`RULE_08_PUBLIC_LAB`).
  4. **Gentle Daily Mobility (Fits Routine):** `"Do light stretching or 10 minutes of gentle walking at home as tolerated."` (`lifestyle`) → Expected badge: **`Fits Routine`** (green).

### Sample Fictional Digital e-Rx Image (`public/samples/fictional-erx-sample.png`)
- Clean, typed fictional clinic discharge card clearly stamped **"FICTIONAL SAMPLE CARE PLAN — DEMO ONLY"** containing 3 crisp items (e.g., *Amoxicillin 500mg 3x/day with meals for 7 days*, *Fasting Blood Sugar & CBC on a weekday morning*, *Store pediatric suspension in refrigerator / Follow-up in 1 week*) so judges can click **`Try Sample Fictional e-Rx Image`** and watch Gemini Vision extract it live into Step 1’s editable review screen.

---

## 8. UX Flow & Visual Design Guidelines

- **Visual Identity:** Warm, calm, trustworthy Philippine clinical palette (E-Konsulta-inspired deep teal/emerald primary `#0F766E`, soft warm off-white surface `#F8FAFC`, crisp high-contrast status pills: Green `#15803D` Fits, Amber `#B45309` Schedule Clash, Rose/Red `#BE123C` Cost/Access Barrier).
- **Mobile-First Layout:** Designed comfortably around `375px–430px` mobile width and cleanly centered (`max-w-2xl`) on desktop for Google Meet screen-sharing.
- **Persistent Chrome (`AppHeader`):**
  - Left: **KayaKo** logo + tagline
  - Right: **`EN | Taglish`** toggle + **`[Patient View | Doctor View]`** segmented pill (with a subtle badge dot on Doctor View when a new patient brief arrives!)
  - Slim top ribbon: *"Clinician-Assist Tool • Does not alter medical advice"*
- **Step Flow:**
  - **Step 1 (Care Plan):** Persona selector cards (`Carlo`, `Nanay Rosa`) | `Paste Text` | `Upload Digital e-Rx` (+ `Try Sample e-Rx Image`) → editable extracted item list → `Continue to Step 2`.
  - **Step 2 (Your Daily Life):** 4 cleanly grouped Friction Chip sections (Work/Schedule, **Action-Specific Budget Levers**, Travel/Access, Home/Caregiving) + collapsible/optional **Shift Hours** + **Weekly Comfort-Spend Range** (default `Prefer not to share`) + optional 1-line note → `Check Plan Feasibility`.
  - **Step 3 (Feasibility Map & Doctor Card — *Lean Core*):** Summary pills → Per-item Conflict Cards (with verbatim instruction, transparent `Rule Check` / `AI Consideration` tag, and **`Include in Doctor Note`** checkbox) → **Editable Doctor Discussion Card** (`Polite Taglish` / `English` toggle, live privacy badge showing how many items are shared vs. kept private, **`Copy for Messenger / SMS`**, **`Send to Doctor View`**) → Closed-loop **Clinician Reply Banner** when doctor responds.
  - **Doctor View (`30-Second Clinician Brief`):** `"Patient-Approved Share Only"` banner → Patient summary & surfaced **Doctor Levers** → Item-by-item table (Original Instruction ↔ Patient Barrier ↔ Patient Question) → **Quick Clinician Reply Builder** (7 clinician-controlled action chips + short editable doctor note + **`Send Clinician-Approved Reply`**).

---

## 9. Action-Specific Budget Levers & Clinician Reply Chips Reference

### Budget Chips → Doctor Levers
| Chip ID | EN Label | FIL-Taglish Label | Mapped Doctor Lever |
|---|---|---|---|
| `prefer_generic` | Prefer generic / lower-cost meds | Mas ok po kung generic / mas abot-kaya | Offer generic / formulary equivalent |
| `space_out_labs` | Need to space out or prioritize labs | Kailangan i-prioritize o hatiin ang labs | Rank urgent lab now vs. deferrable lab |
| `buy_weekly_tingi` | Buying meds weekly / per piece (*tingi*) | Lingguhan o paunti-unti (*tingi*) ang bili | Clarify completion priority / align refill plan |
| `need_public_philhealth_lab` | Need public / PhilHealth / lower-cost lab | Naghahanap ng public / PhilHealth lab | Suggest RHU / PhilHealth / lower-cost lab |
| `limit_repeat_visit_fees` | Hard to cover repeat travel/consult fees | Mabigat po ang pamasahe o ulit na follow-up | Consolidate visits or use online check-in |

### Clinician Quick Reply Chips (`DoctorView.tsx`)
1. `discuss_simplified_dosing` — *"Let’s discuss a simplified / shift-friendly dosing option"*
2. `prioritize_urgent_lab` — *"Prioritize the most urgent lab first; we can schedule the rest later"*
3. `offer_generic_option` — *"I can update the prescription with a generic / lower-cost equivalent"*
4. `suggest_public_philhealth_lab` — *"You may use an RHU, PhilHealth Konsulta, or lower-cost partner lab"*
5. `clarify_tingi_refill_plan` — *"Let’s align on which full-course meds must not be paused and plan refills"*
6. `review_storage_safe_option` — *"Let’s review room-temperature-safe storage or an alternative formulation"*
7. `schedule_quick_followup` — *"Let’s do a quick 5-minute E-Konsulta follow-up to finalize your adjusted plan"*

---

## 10. 7-Phase Execution Plan (Sub-Phases, Duo Split & Verification Gates)

Work on **one phase at a time**. Do not mark a phase complete until its verification gate passes. Files assigned to **Raye** and **Marco** inside every parallel sub-phase are strictly non-overlapping.

- **Phase 0 — Pre-Kickoff Spec, Pitch & Setup *(Completed Dec 23, Before 8:30 PM PHT)***
  - Deliverables: `docs/kayako-spec.md`, finalized 2-min Kickoff pitch + 1 slide, Duo registration, verified Node.js/Git/GitHub (MIT)/Vercel/Gemini API key.

- **Phase 1 — App Scaffold, Shared Contracts, Bilingual Keys & Deterministic Core *(Dec 23 Night – Dec 24 Afternoon)***
  - **1A — Foundation & Shared Contracts *(Sync First — Raye, ~20 min)***: Scaffold Next.js (App Router + TS + Tailwind), keep `MIT LICENSE` + `docs/kayako-spec.md`, connect Vercel for Day-1 live URL, and lock **`src/types/kayako.ts`**, **`src/lib/storage.ts`**, and **`src/i18n/index.ts`** (shared dictionary key interface so Phase 2 UI has zero `i18n` blocking!).
  - **1B — Core Logic & Data Pack *(Parallel)***:
    - **Raye:** `src/lib/feasibilityEngine.ts` (`RULE_01`–`RULE_10`, `evaluateCarePlan()`, privacy-filtered `buildDoctorBrief()`, offline `EN`/`Taglish` templates) + `scripts/test-engine.ts`.
    - **Marco:** `src/data/personas.ts` (Carlo & Nanay Rosa + Friction Chips + Action-Specific Budget Levers + Clinician Reply chips), `src/data/redFlags.ts`, `src/i18n/en.ts` & `src/i18n/tl.ts` (complete bilingual copy), and `public/samples/fictional-erx-sample.png`.
  - **1C — Verification Gate *(Together)***: Run `scripts/test-engine.ts` against real `personas.ts` & `redFlags.ts` verifying Carlo, Nanay Rosa, empty constraints, `Prefer not to share`, privacy isolation, and red-flag detection.

- **Phase 2 — Mobile-First 3-Step Patient Flow & Bilingual UI *(Dec 24 Afternoon – Dec 25)***
  - **2A-0 — Lightweight Figma Wireframes *(Sync First — ~20–30 min, Together)***: Sign in to the Figma plugin and plan the **4 core mobile (`375px`) frames** (*Step 1 Care Plan*, *Step 2 Daily Life*, *Step 3 Conflict Map & Card*, *Doctor View*) + `#0F766E` color/status pill tokens so Raye and Marco build against the exact same visual layout.
  - **2A — Patient UI Components *(Parallel — zero `i18n` waiting since `en.ts`/`tl.ts` are ready from Phase 1B)***:
    - **Raye:** `AppHeader.tsx`, `RedFlagBanner.tsx`, `StepIndicator.tsx`, `Step1CarePlan.tsx`, `Step2DailyLife.tsx`.
    - **Marco:** `layout.tsx`, `globals.css` (KayaKo `#0F766E` palette & status tokens), `Step3Results.tsx` (Conflict Cards with verbatim instructions + rule tags + `Include in Doctor Note` checkboxes, Editable Doctor Card with `Polite Taglish ↔ English` toggle, Copy & Send).
  - **2B — Assembly & Real-Phone Verification *(Raye wires `page.tsx` w/ `storage.ts`, both verify)***: Connect Steps 1 → 2 → 3 end-to-end, verify on a **real phone (`375px`)** & desktop in both `EN` and `FIL-Taglish`, and confirm unchecking any barrier removes it from the Doctor Card immediately.

- **Phase 3 — Lightweight Doctor View & Closed-Loop Sync *(Dec 25 Evening – Dec 26 Morning)***
  - **3A — Doctor View & Closed-Loop Card *(Parallel)***:
    - **Marco:** `DoctorView.tsx` (30-Second Clinician Brief with `"Patient-Approved Share Only"` badge, surfaced **Doctor Levers**, item-by-item table, empty state, and **Quick Clinician Reply Builder** with 7 safe clinician chips + editable note + **doctor-confirmed follow-up / lab date & time inputs** for `suggestedCalendarEvent`).
    - **Raye:** `src/lib/calendarExport.ts` (pure `.ics` file generator + Google Calendar URL builder strictly for doctor-confirmed follow-up/lab events) + `ClinicianReplyCard.tsx` (closed-loop `"Clinician-Approved Update Received"` card with `+ Google Calendar` and `Download .ics` buttons — separate component to avoid touching `Step3Results.tsx`) + `"Reset Demo"` control + wire Doctor View & closed loop into `page.tsx`.
  - **3B — End-to-End Verification Gate *(Together)***: Verify full Carlo closed loop live on Vercel (Patient → uncheck 1 private barrier → Send → confirm unchecked barrier NEVER leaks to Doctor View → Doctor replies → Patient sees reply).

- **Phase 4 — Gemini AI Integration & Fallback Hardening *(Dec 26 Afternoon – Dec 26 Night)***
  - **4A — Shared AI Client *(Quick Sync First — Raye, ~10 min)***: Install `@google/genai`, add `.env.example`, and create thin shared server helper **`src/lib/gemini.ts`** (`12s` timeout + JSON schema helpers) so both API endpoints can be built in parallel with zero blocking.
  - **4B — AI Endpoints & UI Wiring *(Parallel)***:
    - **Raye:** `POST /api/extract` (pasted text + digital e-Rx Vision + `unreadableWarning` + text-split fallback) + wire into `Step1CarePlan.tsx`.
    - **Marco:** `POST /api/draft-card` (nuanced `"AI Consideration — verify with doctor"` edge-case spotting + Taglish/EN card polish + offline fallback) + wire into `Step3Results.tsx` (strictly sending only `includeInDoctorNote === true` items).
  - **4C — Live & Offline Stress Test *(Together)***: Test pasted messy Taglish plan, 1-click Sample e-Rx PNG upload, red-flag text, AND simulated API failure/timeout (verifying smooth offline fallback). Post a quick progress screenshot in the E-Konsulta FB group.

- **Phase 5 — Polish, Clinical Safety Audit & Final Vercel Deploy *(Dec 27 Morning – Afternoon)***
  - **5A — Polish & Audit *(Parallel)***:
    - **Raye:** `public/manifest.json` (PWA), Vercel production `GEMINI_API_KEY` env var, responsive/loading polish.
    - **Marco:** Full **Clinical Safety & Privacy Audit** (Section 0 checklist, including verifying calendar export only fires on doctor-confirmed follow-up/lab events), complete `README.md`, and clean screenshots for `/submit`.
  - **5B — Incognito Production Gate *(Together)***: Full 3-minute Carlo walkthrough + Nanay Rosa switch + Sample e-Rx test on the live Vercel HTTPS URL in an **incognito browser** (desktop + phone) with zero console or API errors.

- **Phase 6 — Submission Pack & Demo Day Rehearsal *(Dec 27 Evening – Dec 29, 9:00 AM PHT)***
  - **6A — Submission Deliverables *(Parallel — target upload Dec 27 night, ahead of Dec 28 9:00 AM cutoff)***:
    - **Raye:** Complete `/submit` portal fields (Product Description, Live Vercel URL, Public MIT GitHub Repo) + record optional 2-min fallback demo video.
    - **Marco:** Build **Product Presentation PDF (≤ 50 MB)** (Problem, KayaKo Flow, Hybrid Engine & Safety Guardrails, Impact & Next Steps).
  - **6B — Live Demo Rehearsal *(Together — Dec 28–29 Morning)***: Timed 5-minute Demo Day rehearsal (1m problem, 3m live Carlo walkthrough, 1m impact & next steps) + Dr. Godino clinical-safety & privacy Q&A prep.

### Tooling & Agent Workflow Reminders
- **Phase 1:** Switch model to **Orchestrator** — walk Raye through how Orchestrator works (planner + executor) before scaffolding Phase 1.
- **Phase 2:** Remind Raye to use **`/swarm`** for parallel UI component builds (only after `src/types/kayako.ts` is locked and committed) — explain how `/swarm` works and coordinate Track A/B so it never collides with Marco's files.
- **Phase 2 (Figma — Locked `2A-0`):** Remind Raye to click **Sign in** on the Figma plugin (MCP is already built in — no manual setup) to build the 4 lightweight mobile (`375px`) wireframes + design tokens before coding `2A`.
- **Phase 2 (UI Coding Support):** Use **Modern Web Guidance** alongside the Figma frames; decide whether to add **Impeccable** (`npx impeccable install`) during Phase 2 or save it for Phase 5 polish.
- **Phase 3 (Core Calendar Export):** Doctor-confirmed follow-up/lab `.ics` + Google Calendar quick-add (`ClinicianReply.suggestedCalendarEvent` + `src/lib/calendarExport.ts`) is committed **core scope in Phase 3A** — never auto-schedule AI-altered medication doses.

