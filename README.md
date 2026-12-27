# KayaKo — Healthcare Plan Feasibility Assistant

> Turning “I understand the plan” into “I can actually follow it.”

KayaKo is a mobile-first, bilingual clinician-assist prototype for the **Christmas Hackathon ’26 for Healthcare** organized by [E-Konsulta Medical Clinic](https://ekonsultaclinic.ph/), a private Philippine online clinic (not the government PhilHealth eKonsulta system).

**Live prototype:** [https://kayako-delta.vercel.app/](https://kayako-delta.vercel.app/)

Built by **Raye and Marco**, BS Computer Science students at UPLB. See [the master specification](docs/kayako-spec.md) for the design and scope.

## Why KayaKo?

After a consultation, a patient may understand their doctor's instructions but struggle to follow them because of night shifts, irregular meals, limited healthcare budgets, travel, storage, or caregiving. Out of *hiya*, they may hesitate to raise these concerns. KayaKo makes those everyday barriers easier to discuss without altering the doctor's care plan.

## How it works

1. **Care Plan** — Choose Carlo or Nanay Rosa, paste a care plan, or try a printed/digital e-Rx image. Review the extracted instructions against the original document and correct any errors before continuing.
2. **Daily Life** — Select practical friction chips, optionally enter shift hours and a weekly comfort-spend range, and decide which context can be shared. No income or salary question is asked.
3. **Feasibility Map** — See which instructions fit the routine and which may present schedule, cost or access barriers, with the original instruction alongside each result. Choose the barriers to share and review the editable English or polite Taglish Doctor Discussion Card. Copy it for messaging or send it to the in-app Doctor View.
4. **Doctor View** — Review only the patient-approved brief, consider practical discussion levers, and compose a clinician-approved reply. A confirmed follow-up or lab appointment can be returned to Patient View for voluntary calendar export.

Patient and Doctor View simulate the care loop in one browser; they are not connected to a clinic's actual patient record system.

## Hybrid architecture

| Layer | Responsibility |
| --- | --- |
| Next.js App Router, React, TypeScript, Tailwind CSS | Mobile-first patient and doctor flows, EN/FIL-Taglish UI, accessibility and responsive layout |
| Deterministic TypeScript rules (`src/lib/feasibilityEngine.ts`) | Transparent, repeatable feasibility classification using the confirmed plan and practical constraints; does not depend on AI |
| Gemini extraction (`POST /api/extract`) | Structured JSON extraction using the server-side Google Gen AI SDK; pasted text defaults to Gemini 3.5 Flash-Lite, while printed/digital e-Rx images retain the existing Vision model (default Gemini Helium) |
| Gemini draft polish (`POST /api/draft-card`) | On explicit request, Gemini selects a contextual bilingual composition plan for every approved barrier using request-local IDs; the API renders vetted nonclinical explanations, openings, transitions and gratitude while preserving the original questions, context and approval closing, with at most two grounded practical considerations, initially private |
| Offline fallback | Preserves deterministic results and editable bilingual templates when Gemini is unavailable, times out or produces invalid output. Text extraction has a basic text-split fallback; the bundled sample image has a matching preset. Other images require a successful vision call or manual text entry. |
| Browser localStorage (`kayako_session_v1`) | Persists the same-browser prototype session and simulates the patient/doctor exchange; Reset Demo clears it |
| Calendar export | Generates a local .ics download or opens a Google Calendar template for a clinician-confirmed follow-up or lab appointment using Asia/Manila time |

Gemini calls run server-side with structured JSON schemas, a bounded timeout and `store: false` in the Interactions API. The application never exposes the API key to client code. AI is optional: the rule engine and offline Discussion Card do not wait for it.

## Clinical safety and privacy

- **Clinician-assist only.** KayaKo does not diagnose, prescribe, determine treatment, or instruct a patient to change a dose, switch medication, or skip/delay a lab. Suggested levers are questions for clinician review, not changes to the care plan.
- **Source fidelity.** The rule engine and shared brief carry the confirmed `originalInstruction` unchanged. Pasted AI instructions must occur in the input; image OCR is not infallible and requires patient review. Cursive handwriting is outside the supported scope.
- **Patient-controlled sharing.** An unchecked conflict is excluded from the generated draft and structured Doctor Brief. The draft endpoint also filters conflicts and matching care-plan items; exact shift hours and the optional budget range are included only when explicitly shared. A general cost barrier may still be shared even if its exact budget range is private.
- **Free text is intentional sharing.** The optional note is included in the draft and evaluated by the app API when polishing, but its text is not sent to Gemini. Manually typed message text is shared when the patient sends or copies it. Review before sharing. Extraction sends the submitted text/image to Gemini; draft polish sends only aggregate approved barrier counts, vetted barrier topic codes and request-local numeric IDs and grounded candidate types/IDs (not the raw plan, names, drafts, or actual budget/shift values).
- **Emergency boundary.** Bilingual keyword screening warns about recognized urgent symptom phrases and blocks normal draft sharing when detected. This is not medical triage and is not exhaustive.
- **Calendar boundary.** The doctor must choose a follow-up/lab type and explicitly confirm the appointment. Calendar exports are opt-in; no medication schedule is generated.
- **Demo data only.** Use built-in sample cases or invented test data. Do not enter real patient names, prescriptions, health records or sensitive identifiers. The bundled e-Rx is intentionally stamped as a demo document.
- **Prototype limitations.** No accounts, authenticated clinician identities, encrypted clinical record storage, server database, or production healthcare compliance claims. LocalStorage is accessible to scripts on the same origin and persists on the device until reset or cleared. Third-party AI and optional calendar providers may process submitted data; `store: false` is not a guarantee of zero provider retention. Do not use KayaKo for real clinical decisions or emergencies.

See [Phase 5A safety and privacy audit](docs/phase-5a-audit.md) for verification evidence and remaining gates.

## Run locally

Prerequisites: Git, Node.js (20.9+; use a supported LTS release), npm.

```bash
git clone https://github.com/ReiEQ/kayako.git
cd kayako
npm ci
cp .env.example .env.local
```

For Gemini extraction and polish, obtain your own key from [Google AI Studio](https://aistudio.google.com/apikey) and set it in `.env.local`:

```dotenv
GEMINI_API_KEY=
# Optional image extraction / Vision: GEMINI_MODEL=gemini-helium
# Optional pasted-text extraction: GEMINI_TEXT_MODEL=gemini-3.5-flash-lite
# Optional AI Polish: GEMINI_POLISH_MODEL=gemini-3.5-flash-lite
```

Leave the key blank to test the fallback. Never commit `.env.local`, expose the key with a `NEXT_PUBLIC_` prefix, or include it in screenshots. For Vercel, configure the server-side environment variable in the project settings and redeploy.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification

```bash
npm run build
npx tsc --noEmit
npx jiti scripts/test-engine.ts
npx jiti scripts/test-phase5-safety.ts
node scripts/test-ai-polish.cjs
```

Optional live Polish benchmark: start the local app with a valid local key, then run `node scripts/benchmark-ai-polish.cjs` in a second terminal. It uses built-in demo cases only and reports actual endpoint latency, validated openings, per-barrier explanations, and fallback reasons. V3 validates every expected barrier ID exactly once; arbitrary AI prose is never inserted. Invalid results preserve the current draft and log only a categorical validation reason.

Run the build before standalone TypeScript checking on a clean checkout, since Next.js generates route/layout types. Use `npm start` to serve the production build locally.

## Repository map

```text
src/app/                   App shell, API routes and session orchestration
src/components/            Patient steps, clinician view and reply card
src/data/                  Sample personas, friction chips and red-flag patterns
src/i18n/                  English and Filipino/Taglish dictionaries
src/lib/                   Rules, Gemini helper, draft safety, storage, calendar
src/types/                 Shared TypeScript contracts
public/                    PWA manifest, icon and printed e-Rx sample
scripts/                   Deterministic and safety verification tests
docs/                      Master specification and audit evidence
```

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 ReiEQ.
