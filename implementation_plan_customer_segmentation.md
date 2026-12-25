# Implementation Plan: Customer Segmentation & Customer Detail (with Mock Campaigns)

This document is the **approved-scope blueprint** for making **Customer Segmentation** intuitive, improving the **customer profile page** opened from a name click, and adding **mock (non-sending) campaign builders** for **one customer** and **one segment**.

---

## 0) Goals

- Owners understand **who** needs attention, **why**, and **what to do next** without reading docs.
- Segment vs health labels are **distinct and explainable**.
- Customer profile is a **single place** for context + next actions (including mock campaigns).
- Campaign UIs are **clearly mock** (preview only, no SMS/push/email integration in this phase).

---

## Part A - Segmentation tab (nine improvements)

### A1) Reframe page hierarchy - story → explore → act

**What to build**

- **Insight strip** (top of tab, above filters): three compact cards:
  - **Visit health:** counts Healthy / At Risk / Churned (with % of listed or total members - define in API).
  - **Largest segment:** name + count + % of base.
  - **High-value at risk:** count of customers matching `status === "At Risk"` AND `lifetimePoints ≥ threshold` (reuse dashboard “high value” threshold or make configurable later).

- **Collapsible “How we label customers”** (default collapsed): 2–3 sentences + bullets:
  - **RFM segment** = recency + frequency + monetary (lifetime points as MVP proxy).
  - **Visit health** = primarily days since last visit (existing rules).

**Data / API**

- Extend `GET /api/dashboard/[restaurant-id]` (or dedicated `customers/summary` slice) to return:
  - `segmentationSummary: { healthy, atRisk, churned, totalMembers, largestRfmSegment, highValueAtRiskCount }`

**Acceptance**

- Owner sees a narrative snapshot before scrolling the table.

---

### A2) Segments visually meaningful

**What to build**

- **Token styles** per RFM segment name (Champions, Loyal, Newly Active, At Risk, Churned, Promising - match actual names from backend):
  - Distinct **border + soft background + icon** (lucide: e.g. Trophy, Heart, Sparkles, AlertTriangle, UserX).
- Do **not** use one purple pill for all.

**Acceptance**

- At a glance, risky vs champion segments read differently.

---

### A3) Split “marketing segment” vs “relationship health” in the table

**What to build**

- Rename / clarify columns:
  - **Segment** → **Value segment** (subtitle: “RFM”)
  - **Status** → **Visit health** (subtitle: “Recency”)
- Optional: when segment label equals health label (e.g. both “At Risk”), show a **muted note**: “Aligned with visit health” to reduce confusion.

**Acceptance**

- Owner understands two dimensions without tooltips only.

---

### A4) Reason chips per row (“why”)

**What to build**

- Under **Customer** cell (name + phone), add 1–2 **micro-facts** as small chips or text:
  - **Last visit:** “X days ago” or date
  - **Visits (90d):** count *(if feasible)*

**Data / API**

- Enrich each customer object from dashboard API with:
  - `lastVisitAt` (ISO or null)
  - `daysSinceLastVisit` (number | null)
  - `visitsLast90Days` (number, optional if query cost OK)

**Implementation notes**

- Derive from `Transaction` where `type === "EARN"` (or last activity) - align with existing “status” logic.

**Acceptance**

- Owner can infer **why** someone is At Risk without opening profile.

---

### A5) Improve segment chips row

**What to build**

- Chips show **name · count · %** (percentage of `totalMembers` or of filtered universe - pick one and document).
- **High value** chip: different visual (outline, not filled purple) + tooltip “Lifetime points ≥ N”.
- Clicking chip toggles filter (existing behavior) + **updates URL query** (optional nice-to-have: `?segment=At Risk`).

**Acceptance**

- “High value” no longer looks like an RFM segment clone.

---

### A6) Default sort + visible sort meaning

**What to build**

- Next to **Sort: Priority** dropdown, add inline text: **“At Risk first, then Churned, then Healthy; ties by lifetime points.”**
- Ensure backend ordering matches UI copy (or adjust sort to match).

**Acceptance**

- No “mystery sort.”

---

### A7) Empty / edge states

**What to build**

- When filtered list is empty:
  - Illustration or icon + copy: “No customers match filters.”
  - Buttons: **Clear filters**, **Reset search**.

**Acceptance**

- Never a blank white table with no explanation.

---

### A8) Polished table styling

**What to build**

- Row hover, clearer typography hierarchy.
- **Sticky table header** inside scroll container (`thead sticky top-0 bg-white z-10`).
- Responsive: horizontal scroll on small widths; avoid squashed pills.

**Acceptance**

- Feels like a product table, not a raw grid.

---

### A9) Owner outcomes - row actions

**What to build**

- Explicit **View profile** button/link (in addition to clickable name).
- **Export CSV** button:
  - Label should reflect filters: e.g. “Export CSV (12 customers)” when filtered.
  - If export API ignores filters today, either extend export endpoint with `segment`, `status`, `query` params **or** show honest copy “Exports full list” until backend supports filter - **prefer extending export**.

**Acceptance**

- Owner always has a clear next step from a row.

---

## Part B - Customer detail page (click name / View profile)

**Route:** `/dashboard/[restaurant-id]/customers/[membership-id]` (existing).

### B1) Information architecture - sections

1. **Header card**
   - Name, phone, member since (if available), **Visit health** badge, **Value segment** badge, **Tier** badge.
2. **Activity snapshot**
   - Last visit (date + days ago)
   - Lifetime points, current points, progress to next tier (reuse tier config)
   - Visits in last 30/90 days (if API provides)
3. **Behavior / value**
   - Simple stats: total visits (EARN count), last bill amount (optional), favorite segment explanation line
4. **Engagement timeline (lightweight)**
   - Last 5–10 transactions: earn / bonus / milestone (read-only list)
5. **Mock campaigns** (this customer)
   - See Part C

### B2) API enrichment

- Extend `GET /api/dashboard/[restaurant-id]/customers/[membership-id]` to include:
  - `rfmSegment`, `status`, `tier`, points, lifetime
  - `lastVisitAt`, `daysSinceLastVisit`, `visitCount`, `visitsLast90Days`
  - Recent `transactions` snippet for timeline

### B3) UX polish

- Clear **Back to segmentation** breadcrumb.
- Loading / error states.
- Mobile-friendly stacked layout.

**Acceptance**

- Owner answers in 10 seconds: *who is this, how valuable, are they slipping, what happened lately?*

---

## Part C - Mock campaigns (MVP: preview only)

**Principle:** UI demonstrates **intent and copy**; **no messages are sent**. Show a persistent **“Mock preview - no messages sent”** banner.

### C1) Mock campaign: single customer (on profile page)

**UI**

- Card **“Suggested outreach (mock)”** with:
  - **Goal** dropdown: Win-back / Thank VIP / Milestone nudge / Custom
  - **Channel** chips (disabled or informational): SMS, WhatsApp, Push - “Coming later”
  - **Message draft** textarea pre-filled from templates based on segment + health + last visit
  - **Offer hook** (optional): link to **duplicate voucher** deep link or “Create similar offer” shortcut to Offers tab (can be stub: toast “Open Offers tab to create”).
  - **Preview** panel: “Customer would see:” message bubble mockup
  - **CTA:** `Copy message` + `Reset draft`

**Logic**

- Pure client-side template strings; no API POST for sending.

### C2) Mock campaign: segment (on segmentation tab)

**UI**

- Button **“Mock segment campaign”** (toolbar next to Export CSV).
- Opens **drawer/modal**:
  - **Segment** selector (current filter or explicit chip)
  - **Estimated audience** count (from current filtered list or server count)
  - **Template** + **personalization tokens** explanation: `{name}`, `{tier}`, `{points}`
  - **Preview** for 3 sample customers (first rows of current list)
  - Banner: mock only

**Logic**

- No send. Optional: `Copy campaign brief` to clipboard (markdown or plain text).

**Acceptance**

- Owner can **practice** messaging and **align** with staff offers workflow without integration.

---

## Part D - Implementation order (recommended)

| Phase | Deliverable |
|-------|-------------|
| D1 | API: customer list enrichment (`lastVisit`, `daysSince`, optional `visits90d`); segmentation summary counts |
| D2 | Segmentation UI: A1, A2, A3, A4, A5, A6, A7, A8, A9 |
| D3 | Customer profile API enrichment + UI sections B1–B3 |
| D4 | Mock single-customer campaign card (C1) |
| D5 | Mock segment campaign modal (C2) |
| D6 | Export CSV aligned with filters (if not already) |

---

## Part E - Testing checklist

- Segmentation loads with summary cards matching table totals.
- Filters + chips + search combine correctly.
- Customer row reason chips match DB activity.
- Profile page shows coherent data for new vs churned vs champion.
- Mock campaign flows never claim a message was sent.
- Build passes; no console errors on tab switch.

---

## Part F - Out of scope (this plan)

- Real SMS/WhatsApp/push providers
- Scheduled campaigns
- A/B testing
- Legal/compliance (opt-in) - only document as future requirement

---

## Approval

Once approved, implementation should follow phases **D1 → D6** in order so the UI always has data to show.
