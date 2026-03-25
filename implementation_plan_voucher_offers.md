# Implementation Plan — Voucher Offers (Owner-First Rebuild)

**Purpose:** Replace / evolve the current voucher system so restaurant owners can design offers in **all common real-world ways**, with **plain-language inputs** and **crystal-clear validity rules** (e.g. “valid today only,” “valid 7 days”).

**Audience:** Product sign-off — broad level, minimal engineering jargon.

**Status:** Awaiting your go-ahead before implementation.

---

## 1. Why rebuild (product goal)

The owner should never think in database fields. They should think like a manager at the door:

- “10% off if they spend ₹500+”
- “₹100 off bills above ₹800, this week only”
- “Free dessert on next visit — code expires in 3 days after they claim it”

The dashboard must make those intents **one obvious path** each, with **sensible defaults** and a **preview** (“Customers will see…”) before publish.

---

## 2. Voucher “shapes” to support (logical designs)

Group into **templates** the owner picks first (then we only ask what matters for that template).

### A. Discount on the bill

| Design | What the owner means (examples) |
|--------|----------------------------------|
| **Percent off** | “10% off” (optional: max discount cap in ₹) |
| **Flat amount off** | “₹100 off” |
| **Percent off above a minimum spend** | “15% off when bill is ₹600+” |
| **Flat off above a minimum spend** | “₹150 off when bill is ₹1,000+” |

### B. Free or bundled value

| Design | Examples |
|--------|------------|
| **Free item** | “Free dessert,” “Free coffee” |
| **Bonus points** | “+200 points when staff completes this at checkout” |
| **Double points** | “2× points on this visit” (staff reminder / next-visit policy — keep messaging honest) |

### C. Usage & fairness (almost every voucher)

| Control | Examples |
|---------|----------|
| **How many times can one customer use it?** | Once, or up to N times |
| **How many total uses across all customers?** | Unlimited, or “first 200 redemptions” (creates urgency) |

*(We keep the same customer journey: claim code → show at counter → staff validates. Rules above shape *eligibility*, not the core flow.)*

---

## 3. Validity — the heart of “intuitive” (must be plain English)

Owners should **not** pick raw calendar timestamps first. They should pick **intent**:

### When does the *campaign* run? (offer visible / claimable)

- **Starts:** Immediately, or a specific start date (optional for MVP phase 2).
- **Ends:**  
  - **No end** (until owner turns it off), **or**  
  - **Ends on a specific date**, **or**  
  - **Runs for N days from when the offer is published** (e.g. “this week’s special”).

### How long is each *claimed code* good for? (per-customer window)

This is separate from “campaign dates” and fixes confusion (“valid 7 days” means what?).

Preset buttons (examples):

- **Valid today only** (expires end of day in restaurant timezone — define timezone in settings later; MVP can use a single default, e.g. Asia/Kolkata).
- **Valid for 24 hours** from claim.
- **Valid for 3 / 5 / 7 / 14 days** from claim.
- **Custom:** owner types a number of days (1–90 or similar cap).

**Rule of thumb for UX:**  
First ask **“When can customers claim this offer?”** (campaign window).  
Then ask **“After they claim, how long is their code valid?”** (redemption window).

---

## 4. Dashboard UX — one intuitive surface

### Step A — Choose a template

Large cards: *Percent off · Flat off · Free item · Bonus points · Double points* (only what we truly support in v1).

### Step B — Guided form (only relevant fields)

- **Discount / value** — sliders or clear inputs with ₹ / % labels.  
- **Conditions** — “Minimum bill” as one field with helper text.  
- **Limits** — simple toggles + numbers: “Limit total redemptions,” “Limit per customer.”  
- **Validity** — the preset buttons from §3, plus short explanations under each option.

### Step C — Preview panel (always visible)

Plain language summary, e.g.:

> *“Customers see: 10% off. Minimum bill ₹500. Code valid 7 days after claim. Campaign runs until you turn it off.”*

### Step D — Publish & manage

- List view: **Active / Scheduled / Paused / Expired** (labels can be simplified in MVP to **On / Off** + dates).  
- **Edit** with warning if people already claimed codes.  
- **Duplicate** offer (copy settings for a new week) — nice-to-have after core works.

---

## 5. Customer & staff experience (unchanged in spirit)

- **Customer:** Sees eligible offers → **Claim** → gets **code** + clear text: **“Use by [date]”** based on redemption window.  
- **Staff:** Enters code + bill amount → system checks **campaign active**, **code not expired**, **min bill**, **not already used** → success or a **single clear error** (“Minimum bill not met,” “Code expired,” “Already used”).

---

## 6. Broad implementation phases (recommended)

### Phase 1 — Foundation & clarity

- Define the **template + field** model (what we store vs what we show).  
- Implement **campaign validity** + **per-claim validity** end-to-end (backend + wallet + staff).  
- Rebuild **owner create/edit** flow with presets (“today,” “7 days,” custom days).  
- **Preview** copy on dashboard.

### Phase 2 — Polish & power

- **Duplicate offer**, **schedule start** (optional).  
- **Timezone** label for “end of day.”  
- Richer empty states and inline help.  
- Analytics row per offer (claims vs completions) — if you want it in same initiative, say so; otherwise later.

### Phase 3 — Optional advanced

- Stacking rules, segment-only offers, staff-only notes — only if needed.

---

## 7. Out of scope for this plan (unless you add them)

- Full POS integration or automatic discount calculation on a connected billing system.  
- Legal/compliance text per region (we can add a generic “Terms apply” line later).

---

## 8. Success criteria (go / no-go)

- [ ] Owner can create each **template** without reading docs.  
- [ ] **Validity** is set only via **plain presets** + optional custom days — no raw datetime pickers required for common cases.  
- [ ] **Preview** matches what customer sees.  
- [ ] **Staff** always gets one-line success or a **clear** failure reason.  
- [ ] Existing claimed codes behave predictably when rules change (we’ll document: e.g. “editing does not revoke already-issued codes” or we **freeze** old codes — decision during build).

---

## 9. Your decision

Reply with:

- **Approved** — proceed with Phase 1 as written (and note any must-have from Phase 2), or  
- **Changes** — e.g. extra templates, different validity presets, or analytics in v1.

Once approved, a separate technical spec can map this plan to schema and APIs before coding.
