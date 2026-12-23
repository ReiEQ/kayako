# KayaKo — Question 3 Answer: Capturing Real-Life Constraints (Friction Chips Plan)

**Decision for `/grill-me` Q3:**  
**Option 2 — Friction Chips + Optional Shift Hours & Budget Range** (using a **2-layer, action-specific design** with per-barrier share toggles so patients avoid *hiya* while doctors get clear, actionable clinical context).

---

## 1. What Are Friction Chips?

**Friction Chips** are small, one-tap toggle buttons (like filter tags in GrabFood or Shopee) that let a patient select everyday logistical barriers ("friction") that clash with their care plan—without typing long essays or answering intrusive personal questions.

### Why They Fit KayaKo
- **Reduces *hiya* (stigma):** Selecting `"Prefer generic / lower-cost equivalent"` feels normal and dignified compared to typing personal financial struggles.
- **Fast on mobile (~15–20 seconds):** 2–4 taps instead of form fatigue.
- **Reliable conflict detection:** Each chip maps to a clean structured tag (e.g., `night_shift`, `no_fridge`, `prefer_generic`) so KayaKo can run deterministic rule checks alongside AI drafting.
- **Patient stays in control:** Includes a **"Choose what to share with your doctor"** toggle per barrier (Keep private vs. Include in doctor card).

---

## 2. Philippine-Context Friction Chips Roster

### A. Work & Schedule
- `Night shift / BPO hours` *(optional follow-up: shift/sleep hours, e.g., 10 PM–6 AM)*
- `Rotating or unpredictable shift`
- `No fixed meal breaks`
- `Hard to take weekday leave`
- `Long daily commute`

### B. Budget & Cost *(2-Layer Progressive Disclosure)*
To avoid giving doctors a vague, confusing `"Tight budget"` label, budget capture uses **two layers**:

1. **Layer 1 — Action-Specific Chips (Each maps to a real clinical lever):**
   - `Prefer generic / lower-cost equivalent` → *Doctor lever: confirm/switch to generic or lower-cost drug class.*
   - `Need to prioritize / space out labs` → *Doctor lever: rank which 1–2 lab tests are most urgent first.*
   - `Need to buy in smaller batches until payday` → *Doctor lever: clarify which meds can be bought weekly (e.g., maintenance) vs. must be taken full-course (e.g., antibiotics).*
   - `Prefer PhilHealth / RHU / public lab options` → *Doctor lever: point to PhilHealth GAMOT, barangay health center, or government lab pathways.*

2. **Layer 2 — Optional "Comfort Spend" Follow-Up *(only shown if a Budget chip is tapped)*:**
   > *"Optional (helps your doctor suggest realistic options — you can skip): Comfortable budget for this week?"*  
   - `[ Under ₱500 ]` · `[ ₱500 – ₱1,500 ]` · `[ ₱1,500+ ]` · `[ Prefer not to share ]`

### C. Home & Storage
- `No refrigerator at home` *(critical for insulin, certain syrups, eye drops)*
- `Shared living space / limited privacy`
- `Often away from home during the day`

### D. Travel, Access & Caregiving
- `Far from lab or hospital`
- `No nearby 24/7 pharmacy`
- `Caring for kids or elderly family`
- `Hard to follow multiple doses alone`

*(Optional: 1-line free-text box at the bottom — "Anything else in your own words, Taglish/English, optional".)*

---

## 3. Example: Patient Taps → Doctor View Output

### Patient Care Plan (Fictional Example)
- *Medicine A — 3× a day with meals*
- *Fasting blood test + 2 additional labs — 7:00 AM weekday*
- *Refrigerated syrup / drops*

### Patient Selection (~20 seconds)
- `[✓] Night shift / BPO hours`
- `[✓] Hard to take weekday leave`
- `[✓] No refrigerator at home`
- `[✓] Prefer generic / lower-cost equivalent`
- `[✓] Need to prioritize / space out labs`
- Optional comfort spend: `₱500 – ₱1,500` *(or `Prefer not to share`)*

### What the Doctor Actually Sees (Zero Confusion)
Instead of a vague *"Patient has schedule and financial constraints"*, the **Doctor View** shows:
- **Schedule / Storage Conflicts:**
  - *Medicine A (3×/day with meals):* Clashes with night shift / irregular meal times → *Patient asks if a once- or twice-daily alternative is appropriate.*
  - *Refrigerated item:* No refrigerator at home → *Patient asks if a room-temperature alternative exists.*
  - *Weekday 7 AM lab:* Hard to take weekday leave → *Patient asks about weekend or alternative timing.*
- **Cost & Access Asks:**
  - Requests generic / lower-cost equivalent where medically appropriate.
  - Requests priority ranking of the 3 labs to stage across paydays.
  - **Weekly comfort range:** `₱500 – ₱1,500` *(or "Not shared — prioritize generics & essential labs")*.

**Safety Rule Preserved:** KayaKo never modifies dosages, substitutes drugs, or tells patients to skip labs—it only surfaces conflicts and drafts polite, editable questions for the clinician to approve.
