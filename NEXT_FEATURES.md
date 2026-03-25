# ReVisit — Next Features (Detailed Build List)

This document lists the **next set of features to build** in ReVisit, explained in simple terms for someone new to the project.

ReVisit is a restaurant retention platform that looks like “loyalty” on the outside, but the real value is a **data-driven CRM + marketing engine**:

- Customers: join quickly, earn points, redeem rewards, and leave fast gamified feedback.
- Staff: award points at checkout and validate/redemptions.
- Owners: see insights (who is at risk, what customers love/hate, what to do next) and run retention campaigns.

Each feature below includes:

- **What it is** (plain-English definition)
- **Why it matters** (restaurant value)
- **What users see** (customer/staff/owner UI)
- **What must “actually work”** vs what can be **mocked** for the MVP
- **Data + API needs** (what to store / endpoints to add)
- **Acceptance checks** (how we know it’s done)

> Notes about the current app
>
> - The app already has: customer wallet + feedback + staff award/redeem + owner dashboard analytics.
> - Some things are still MVP shortcuts (for example, some routes default to “first restaurant in DB”). Several features below explicitly remove those shortcuts so ReVisit feels like a real platform.

---

## 1) Make everything restaurant-scoped (true multi-tenant behavior)

### What it is
Right now, ReVisit supports multiple restaurants in the database, but a few important workflows still behave like “single restaurant” (they pick the first restaurant record). This feature makes **every** loyalty action explicitly tied to a restaurant.

### Why it matters
Restaurants must trust that:

- points and rewards belong to *their* program,
- staff can’t accidentally award points into the wrong restaurant,
- analytics and campaigns are scoped correctly.

### What users see
- **Customers**: join a specific restaurant (QR/link), and their wallet clearly reflects that restaurant.
- **Staff**: select restaurant (or login into a restaurant) before awarding/redeeming.
- **Owners**: dashboard only shows their restaurant’s data.

### Must actually work (not mocked)
- All point award, redeem, join, wallet fetch, history, feedback, and dashboard calls must include `restaurantId`.
- No “fallback to first restaurant in DB” for actions that change money/points.

### Can be mocked
- Staff “authentication” can remain simple (no roles yet) as long as restaurant scoping is explicit.

### Data + API needs
- No new tables required.
- Update/standardize existing endpoints to require `restaurantId` where appropriate.

### Acceptance checks
- Creating/redeeming a code for Restaurant A cannot affect Restaurant B.
- Customer can belong to multiple restaurants and see correct wallets.

---

## 2) Enforce dashboard PIN on the server (real access control)

### What it is
Owners access `/dashboard/[restaurant-id]` with a PIN. The UI already asks for a PIN; this feature ensures the **API also checks the PIN**.

### Why it matters
Without server enforcement, anyone who guesses a URL can fetch the entire CRM dataset. Even for an MVP demo, it’s important for credibility.

### What users see
- **Owners**: same flow (enter PIN), but it’s truly protected.
- **Non-owners**: “Incorrect PIN” and no data.

### Must actually work
- Dashboard API routes (and export/reward management APIs) must validate the PIN against `Restaurant.dashboardPin`.

### Can be mocked
- We can keep the PIN passed as a query param or header for MVP. Production-grade auth (cookies/JWT) is not required yet.

### Data + API needs
- Uses existing `Restaurant.dashboardPin`.
- Standardize how the PIN is provided (query param or header) and apply to all dashboard endpoints.

### Acceptance checks
- Hitting `/api/dashboard/[restaurant-id]` without the correct PIN returns `401/403`.
- Export CSV route is also protected.

---

## 3) Add a proper transaction ledger entry for redemptions (“points out”)

### What it is
When staff validates a redemption code, points are deducted, but the system does not always record a corresponding “points spent” event in the transaction ledger.

### Why it matters
Restaurants and customers both need a trustworthy ledger:

- Customers: “Why did my points drop?”
- Owners: “How many points were redeemed and on what?”
- Analytics: points issued vs points redeemed is a fundamental KPI.

### What users see
- **Customer wallet history** shows a clear “Redeemed: Free Fries (-100 pts)” entry.
- **Dashboard** shows accurate redemption totals and cost.

### Must actually work
- Each completed redemption creates a corresponding transaction record (ex: `type: "REDEEM"` or a dedicated model).

### Can be mocked
- None; this is core accounting/audit trail.

### Data + API needs
- Option A (fastest): allow `Transaction.type` to include `REDEEM` and add fields like `rewardId` (or store details in JSON).
- Option B (cleaner): keep redemption info in `Redemption` but add a transaction row that references redemption ID.

### Acceptance checks
- Redeeming reduces balance and creates a matching ledger line item.
- Wallet “Recent activity” matches the balance changes.

---

## 4) Customer “Inbox” (in-app messaging feed)

### What it is
A simple customer inbox screen that shows important communications:

- “You have an offer from Burger House”
- “Your points are expiring soon”
- “Rate your last visit for +10 points”

### Why it matters
This unlocks marketing value **without needing real SMS/WhatsApp integrations** yet. It also makes campaigns visible inside the product.

### What users see
- **Customer**: a bell/inbox icon with messages and CTAs.
- **Owner**: can “send” campaigns (even if delivery is mocked), and customers see them in the inbox.

### Must actually work
- Messages persist per user+restaurant (not just UI placeholders).
- Message states (unread/read, clicked) are tracked.

### Can be mocked
- External delivery (SMS/WhatsApp/push) is mocked; we show it as in-app inbox items.

### Data + API needs
- Add `Message` model (or `Notification`) to Prisma:
  - `restaurantId`, `userId` (or membershipId), title/body, CTA link, `status` (unread/read), timestamps, `source` (campaign/system).
- APIs:
  - `GET /api/customer/inbox?userId=...&restaurantId=...`
  - `POST /api/customer/inbox/read` (mark read)
  - optional: `POST /api/customer/inbox/click` (track engagement)

### Acceptance checks
- Customers see a message created by the restaurant.
- Clicking a message updates “clicked” metrics (used later for campaign reporting).

---

## 5) Segmentation engine (RFM + lifecycle segments)

### What it is
Automatic customer grouping based on behavior. Two common segmentation approaches:

- **RFM**: Recency (how recently they visited), Frequency (how often), Monetary (how much they spend).
- **Lifecycle**: New → Activated → Regular → VIP → Slipping → Churned.

### Why it matters
Segmentation turns a “list of customers” into actions:

- “Send a winback offer to At Risk customers”
- “Reward VIPs with surprise perks”
- “Nudge new signups to make their second visit”

### What users see
- **Owner dashboard**: segment counts, clickable lists, and “recommended next action”.
- **Owner CRM**: filter customers by segment, tier, last-visit window, average bill size, rating history.

### Must actually work
- Segment assignment based on real transaction history.
- Segments update as new visits occur.

### Can be mocked
- “AI recommendations” wording can be rule-based (ex: “If At Risk > 50, recommend Winback campaign”).

### Data + API needs
- Initially, segmentation can be computed on the fly from transactions.
- Later optimization (optional): store a computed `segment` field on Membership for faster querying.
- Dashboard API should return:
  - segment breakdown
  - customer list with segment label

### Acceptance checks
- A customer who visits today moves into “Recent/Healthy” segments.
- A customer who hasn’t visited in 60+ days moves into “At Risk/Churned”.

---

## 6) Customer profile pages (CRM “customer timeline”)

### What it is
An owner-facing detail page for a single customer that answers:

- Who is this person?
- What did they do (visits, redemptions)?
- What did they say (feedback)?
- Are they valuable / at risk?
- What should I do next?

### Why it matters
This is where the “CRM” feeling becomes real, and it supports campaigns + recovery flows.

### What users see
- **Owner**: click a customer in dashboard → see profile:
  - points/tier, last visit date, visits trend, average bill
  - feedback highlights (best/worst)
  - redemptions and offers used
  - “recommended next action” buttons (create campaign, issue voucher)

### Must actually work
- Profile is backed by real data in DB.

### Can be mocked
- Customer “notes” and “tags” can be mocked at first, but ideally persisted soon.

### Data + API needs
- Add endpoint like:
  - `GET /api/dashboard/[restaurant-id]/customers/[membership-id]` (or by user id)
- Optionally add `CustomerNote` model:
  - `restaurantId`, `membershipId`, note text, createdBy, createdAt

### Acceptance checks
- Owner can open a customer and see accurate history and computed stats.

---

## 7) Campaign builder v1 (target → offer → schedule → results)

### What it is
A dashboard feature where owners create marketing campaigns in a guided way:

1. Choose an audience (segment or filter).
2. Choose an offer (points or voucher).
3. Choose when to send.
4. Track what happened.

### Why it matters
This is the core “CRM + marketing engine” value. Loyalty is the wrapper; campaigns are the revenue driver.

### What users see
- **Owner dashboard**:
  - Campaign templates (Winback, Birthday, New member activation, VIP thank-you)
  - Create campaign wizard
  - Campaign list + status
  - Results: sent, opened, redeemed/used, return visits, revenue proxy
- **Customer app**:
  - Offer appears in Inbox + optionally on wallet as a banner (“Special offer for you”).

### Must actually work
- Campaign records stored in DB.
- Audience selection is deterministic (who is targeted).
- Offer is visible to targeted customers inside the product (inbox/banners).
- Results tracking inside the product (opens, clicks, voucher use, etc.).

### Can be mocked
- External delivery (SMS/WhatsApp/email) is mocked.
- “Incremental lift” can be labeled as estimated/simulated if you don’t implement control groups yet.

### Data + API needs
Add new models:

- `Campaign`:
  - `restaurantId`, name, type/template, status, schedule time
  - `audienceDefinition` (JSON: segment/filter rules)
  - `offerId` (or embedded offer payload)
- `CampaignRecipient` (snapshot audience at send-time):
  - `campaignId`, `membershipId`, delivery status, timestamps
- `CampaignEvent`:
  - `campaignId`, `membershipId`, event type (`SENT`, `OPENED`, `CLICKED`, `REDEEMED`), timestamp

Add APIs:

- Owner:
  - `POST /api/dashboard/[restaurant-id]/campaigns` (create)
  - `GET /api/dashboard/[restaurant-id]/campaigns` (list)
  - `GET /api/dashboard/[restaurant-id]/campaigns/[id]` (details)
  - `POST /api/dashboard/[restaurant-id]/campaigns/[id]/send` (manual trigger for MVP)
- Customer:
  - inbox endpoints (Feature #4) + event tracking endpoints

### Acceptance checks
- Owner can create a “Winback” campaign to At Risk customers.
- Targeted customer sees the offer in the app.
- When customer uses the offer, the campaign shows measurable results.

---

## 8) Voucher-style offers (not just “points-cost rewards”)

### What it is
Today rewards are mostly “spend points to claim X”. For marketing, restaurants often need **conditional offers**:

- “10% off next bill”
- “Free dessert on next visit”
- “Double points this week”
- “₹100 off on bills above ₹500”

### Why it matters
This is how restaurants run campaigns in real life. It’s also easier to sell as “retention engine” than only points.

### What users see
- **Owner**: offer builder (simple rules) and attach offers to campaigns.
- **Customer**: sees vouchers in wallet + inbox; can show voucher code to staff.
- **Staff**: validates voucher code and marks it used.

### Must actually work
- Voucher has rules and usage limits.
- Voucher can be validated and marked used in staff UI.

### Can be mocked
- Automatic bill discount calculations can be simplified:
  - Staff can manually enter bill amount and the system tells them eligibility.

### Data + API needs
Add models:

- `Offer` / `Voucher`:
  - type (percent off, flat off, free item, bonus points)
  - conditions (min bill, date range, usage limits)
- `VoucherRedemption`:
  - which membership used it, when, status

APIs:
- Create/update offers in dashboard
- Validate/consume voucher in staff portal

### Acceptance checks
- Owner creates “10% off next visit” voucher.
- Customer sees it.
- Staff validates and consumes it exactly once.

---

## 9) Program builder (owner configures loyalty program in UI)

### What it is
A dashboard “program builder” that lets owners configure:

- points earning rate
- welcome bonus and expiry
- tiers (names, thresholds, multipliers)
- milestone rewards (“every 10th visit free coffee”)

### Why it matters
This makes ReVisit feel like a real product for restaurants: “I can set up my loyalty program in minutes”.

### What users see
- **Owner**: a guided builder with previews:
  - “Points per ₹100”
  - “Welcome bonus”
  - “Tier ladder”
  - “Milestone stamp card”
- **Customer**: wallet instantly reflects the new program (tiers, progress, stamp card rules).

### Must actually work
- Program settings are saved to the restaurant record and used by award/wallet logic.

### Can be mocked
- Advanced rule engine (happy hours, category multipliers) can wait.

### Data + API needs
- Mostly existing fields in `Restaurant` + `tierConfig` JSON.
- Add API:
  - `PATCH /api/dashboard/[restaurant-id]/program` (update config)
- Add validation + backward compatibility for `tierConfig` JSON.

### Acceptance checks
- Owner changes tier thresholds and customer tier recalculations reflect it.

---

## 10) QR code join flow (real onboarding)

### What it is
Restaurants will onboard customers via QR on table/receipt. Scanning should land the user at the correct restaurant join page.

### Why it matters
This is the real-world acquisition loop. Without QR join, loyalty feels like a toy.

### What users see
- **Customer**:
  - scans QR → lands on “Join Burger House” page
  - logs in with phone/OTP (demo is fine)
  - taps “Join” and immediately sees wallet
- **Owner/Staff**:
  - a “Download QR” button in dashboard

### Must actually work
- QR encodes restaurant ID and routes correctly.

### Can be mocked
- OTP remains demo (000000) for MVP.

### Data + API needs
- No new tables.
- Add dashboard endpoint or UI action to generate QR image (can be client-generated).

### Acceptance checks
- QR reliably lands on the intended restaurant join experience.

---

## 11) Referral program (customer-driven growth)

### What it is
Customers can invite friends. When the friend joins and completes their first paid visit, both receive a reward.

### Why it matters
Referrals are a cheap acquisition channel for restaurants and a strong “viral loop” for ReVisit demos.

### What users see
- **Customer**:
  - “Invite friends” card in wallet
  - share/copy referral code
  - “You earned referral bonus!” notification when it triggers
- **Owner**:
  - referral analytics: invites sent, conversions, cost, revenue proxy

### Must actually work
- Referral is tracked to a specific referrer.
- Bonus only triggers after referred customer’s first EARN visit.

### Can be mocked
- Sharing integration can be simple “copy link/code”.

### Data + API needs
Add models:
- `Referral`:
  - `restaurantId`, `referrerMembershipId`, referred phone/user id, status
- `ReferralRewardEvent`:
  - when it triggered, bonus awarded, linked to transaction

APIs:
- generate referral code/link
- accept referral at join time

### Acceptance checks
- Friend joins with referral → after first visit, both balances increment.

---

## 12) Bad-feedback recovery workflow (“make it right”)

### What it is
If a customer gives a low rating, ReVisit should help restaurants recover:

- flag the visit
- ask a 1-tap “what went wrong?”
- allow owner to issue a small apology offer/voucher

### Why it matters
This is one of the most valuable intelligence loops for restaurants. “Prevent churn” is the promise.

### What users see
- **Customer**:
  - after a low rating, sees an optional follow-up question
  - may receive a recovery voucher in inbox
- **Owner**:
  - “Needs attention” list
  - quick action: “send apology voucher” or “mark resolved”

### Must actually work
- Low feedback is flagged and visible in dashboard.
- Recovery action creates a real offer/voucher.

### Can be mocked
- “Manager contacted customer” can be a checkbox and notes for MVP (no real calling).

### Data + API needs
- `FeedbackCase` model:
  - membershipId, transactionId, severity, status (open/resolved), notes
- APIs to list/open/resolve cases and issue recovery offers.

### Acceptance checks
- A 2–3 star visit creates an “open case” and owner can send a voucher.

---

## 13) “Proof of value” analytics (cohorts + uplift narrative)

### What it is
Dashboards that answer: “Is this improving retention?”

Minimum set:
- cohort retention (customers joined in week X → returned within 7/14/30 days)
- campaign outcomes (return visits after campaign)
- churn rate trend

### Why it matters
Restaurants buy outcomes. This is what convinces a skeptical owner.

### What users see
- **Owner**: “Retention improving” story with simple, clear charts and plain-language summaries.

### Must actually work
- Cohort calculations based on real membership and transaction timestamps.

### Can be mocked
- Industry benchmarks can be mocked (but clearly labeled as estimates) unless you have cross-restaurant normalized data.

### Data + API needs
- Usually computed on the fly from transactions.
- Optionally precompute daily aggregates for performance later.

### Acceptance checks
- Cohort chart updates when new visits happen.

---

## 14) Staff “customer lookup” + at-checkout intelligence

### What it is
Before awarding points, staff can quickly see:

- the customer’s tier and current points
- whether they are “At Risk”
- if they have an active voucher to use

### Why it matters
It creates a premium in-store experience and drives redemption/campaign ROI.

### What users see
- **Staff**:
  - search by phone
  - sees “Customer card” with tier, points, last visit, offers
  - quick actions: apply voucher / award points / redeem

### Must actually work
- Lookup returns real membership + active offers/vouchers.

### Can be mocked
- Staff authentication can remain simple initially.

### Data + API needs
- `GET /api/staff/customer?phone=...&restaurantId=...` returning:
  - membership summary, last visit, active vouchers, pending milestone codes

### Acceptance checks
- Staff can correctly identify and help the customer use an offer.

---

## 15) Data integrity & housekeeping jobs (expiry + consistency)

### What it is
Background tasks that keep data correct:

- expiring bonus points (set `isExpired` and adjust balance)
- cleaning up old pending codes
- recomputing derived metrics if needed

### Why it matters
Makes the system feel reliable and prevents “balance drift”.

### What users see
- **Customer**: accurate expiring points warnings; balances remain correct.
- **Owner**: accurate totals in dashboard.

### Must actually work
- Expiry rules must be enforced (especially because the UI already warns about expiring points).

### Can be mocked
- “Cron” can be simulated by running the job during API calls in dev, or a manual “Run maintenance” button in dashboard for MVP.

### Data + API needs
- A maintenance job runner function.
- Optionally store `lastMaintenanceRunAt` per restaurant/system.

### Acceptance checks
- Points with `expiresAt < now` are marked expired and no longer usable.

---

## 16) Roles & permissions (owner vs staff)

### What it is
Basic role separation:

- staff can award/redeem
- owner can view dashboard, create campaigns, configure program

### Why it matters
Even as an MVP, restaurants will ask “can staff see my analytics?”.

### What users see
- **Staff**: staff portal access (simple PIN or link)
- **Owner**: dashboard access with owner PIN (or owner login)

### Must actually work
- Role gating on server routes.

### Can be mocked
- User management UI can be minimal: “set staff PIN” in dashboard.

### Data + API needs
- Add `StaffPin` or `Restaurant.staffPin` (or a small `StaffUser` table).
- Protect staff APIs similarly to dashboard PIN (MVP approach).

### Acceptance checks
- Staff cannot call owner-only endpoints.

---

## 17) “Demo mode” scripting (make the prototype sell itself)

### What it is
A guided demo path and seeded example data that makes every workflow easy to show:

- sample customers in each segment
- sample campaigns with visible results
- sample feedback patterns

### Why it matters
Most MVP demos fail because the data is empty. This makes ReVisit look alive instantly.

### What users see
- **Owner**: “Demo insights” toggle with preloaded charts and segments.
- **Customer**: realistic wallets and visits.

### Must actually work
- Seed scripts create meaningful data across the whole lifecycle.

### Can be mocked
- Some campaign results can be pre-seeded for storytelling, as long as clearly marked as sample/demo in UI.

### Data + API needs
- Extend seed script to create:
  - memberships across time
  - earn transactions
  - feedback payloads
  - redemptions and offers
  - campaigns and events (optional)

### Acceptance checks
- Fresh seed → dashboard shows insights immediately without manual actions.

---

## Suggested implementation order (if you want maximum value fast)

If you’re building one-by-one, this order creates the most “restaurant value” earliest:

1. **Restaurant scoping** (Feature #1)
2. **Dashboard PIN enforcement** (Feature #2)
3. **Redemption ledger entry** (Feature #3)
4. **Customer Inbox** (Feature #4)
5. **Segmentation engine** (Feature #5)
6. **Customer profiles (CRM)** (Feature #6)
7. **Campaign builder v1** (Feature #7)
8. **Voucher offers** (Feature #8)
9. **Program builder** (Feature #9)
10. **QR join** (Feature #10)
11. **Referrals** (Feature #11)
12. **Bad-feedback recovery** (Feature #12)
13. **Proof-of-value analytics** (Feature #13)
14. **Staff lookup intelligence** (Feature #14)
15. **Expiry/maintenance jobs** (Feature #15)
16. **Roles & permissions** (Feature #16)
17. **Demo scripting** (Feature #17)

