# Implementation Plan — Rewards Manager (MVP)

**Status:** Draft for your approval — **no code changes have been made** for this feature yet.  
**Process:** Per your request, this document is the confirmation step **before** implementation. Future builds will follow the same pattern unless you change it.

---

## 1. Goal

Make the **Rewards Manager** tab on `/dashboard/[restaurant-id]` fully functional:

| Capability | MVP behavior |
|------------|----------------|
| Create reward | Modal → POST API → new card in grid (no full reload) |
| Edit reward | Modal prefilled → PATCH → card updates |
| Activate / deactivate | Soft toggle `isActive` only (no hard delete in UI) |
| Milestone safety | Block deactivating a reward that is `Restaurant.milestoneRewardId` with a clear error |
| Customer wallet | Already loads `isActive: true` rewards — no API change required beyond owner actions being correct |
| Auth | PIN parity with other dashboard APIs (`offers`, `program`, main dashboard GET) |

---

## 2. Current codebase snapshot

| Piece | Today |
|-------|--------|
| `POST /api/dashboard/rewards` | Creates reward with `restaurantId`, `name`, `pointsCost`; **no PIN**, minimal validation |
| `PATCH/DELETE /api/dashboard/rewards/[id]` | Updates by id only; **no PIN**, **no restaurant ownership check**; DELETE = soft `isActive: false` |
| Dashboard UI | Rewards tab: placeholder “Add New Reward”, non-functional “Create Reward”, static “Edit” |
| `GET /api/dashboard/[restaurant-id]` | Returns `rewards` for the restaurant (used after login) |
| Wallet | `GET /api/customer/wallet` — `findMany` rewards where `isActive: true` |
| Milestone | `Restaurant.milestoneRewardId` points to a `Reward` id |

---

## 3. Backend plan

### 3.1 PIN + ownership (all mutating routes)

- **Convention (aligned with existing dashboard APIs):** pass `pin` as a **query parameter** (e.g. `?pin=1234`), same as `/api/dashboard/[restaurant-id]/offers` and `/program`.
- **POST `/api/dashboard/rewards`**
  - Require `restaurantId` + `pin`.
  - Load `Restaurant` by `restaurantId`; reject if missing (`404`) or `pin !== dashboardPin` (`401`).
  - Validate body (see §3.3); then `prisma.reward.create`.
- **PATCH `/api/dashboard/rewards/[id]`**
  - Require `pin` (query).
  - Load reward by `id` **with** `restaurantId` (or fetch reward then load restaurant).
  - Verify `pin` against that restaurant’s `dashboardPin`.
  - Verify `reward.restaurantId` matches the restaurant implied by the request (see below).
  - **Request shape:** either require `restaurantId` in body (must match `reward.restaurantId`) or derive only from DB after ownership check. **Recommendation:** require `restaurantId` in body and assert `reward.restaurantId === restaurantId` to prevent cross-restaurant id guessing.
- **DELETE `/api/dashboard/rewards/[id]`** (keep as soft-deactivate only)
  - Same PIN + ownership as PATCH.
  - **Milestone guard:** if `restaurant.milestoneRewardId === reward.id`, return **`400`** with message: *This reward is used by your milestone program. Change the milestone reward in Program Builder first.*
  - Otherwise set `isActive: false` (same as today).

**Note:** “Deactivate” in the UI can call **PATCH** with `{ isActive: false }` **or** **DELETE** (both soft). Pick one for consistency; recommendation: **PATCH** for explicit `isActive` toggles, **DELETE** unused or reserved for future hard-delete — for MVP, **use PATCH only** for activate/deactivate to avoid two code paths.

### 3.2 Activate (reactivate)

- **PATCH** with `{ isActive: true }` after PIN + ownership checks.
- No milestone conflict when activating.

### 3.3 Input validation (server)

| Field | Rule |
|-------|------|
| `name` | Non-empty string after trim |
| `pointsCost` | Integer `> 0` |
| `description` | Optional; if present, max length (e.g. 2000 chars) — **suggested** |
| `isActive` | Boolean when provided |

### 3.4 Milestone safety (deactivate only)

- On **PATCH** where `isActive === false` **or** on **DELETE** if we keep using it:
  - If `restaurant.milestoneRewardId === rewardId` → **block** with explicit error (no silent auto-clear in MVP).

### 3.5 Optional: GET list with PIN

- Not required if dashboard already returns `rewards` on main dashboard GET after login. **No new GET** unless we need a dedicated refresh endpoint; frontend can re-call `verifyPin`/dashboard fetch after mutations for consistency.

---

## 4. Frontend plan (`src/app/dashboard/[restaurant-id]/page.tsx`)

### 4.1 State

- `rewardsState: Reward[]` — initialized from `dashboardData.rewards` when dashboard loads / `verifyPin` succeeds.
- Modal: `rewardModalOpen`, `rewardModalMode: 'create' | 'edit'`, `editingRewardId`, `rewardForm`, `rewardError`, `rewardSaving`.
- Keep `dashboardData.rewards` in sync when convenient **or** treat `rewardsState` as source of truth for the Rewards tab and refresh `dashboardData` on successful mutation via partial update or second `verifyPin` (MVP: **update local state from API response** only).

### 4.2 UI

- Replace placeholder **Add New Reward** / **Create Reward** → opens **RewardFormModal**.
- **Edit** on card → same modal, prefilled.
- Card: badge **Active** / **Inactive**; opacity or border for inactive.
- Actions: **Edit**; **Deactivate** or **Activate** (PATCH `isActive`).
- **No** destructive delete button.
- Loading: disable buttons while `rewardSaving`; inline error in modal + optional small toast/banner on success.

### 4.3 Styling

- Reuse existing patterns: `rounded-2xl/3xl`, `glass-card`-like panels, `btn-primary`, no clutter.

### 4.4 Session / PIN errors

- On `401` from rewards API: clear message (“Incorrect PIN” / session) and optionally `sessionStorage` cleanup + force re-login — **match** behavior you want for other dashboard actions (minimal: show error in modal + `setError` on main dashboard if needed).

---

## 5. Data consistency

| Surface | Expected |
|---------|----------|
| Customer wallet | Next wallet fetch shows only active rewards — automatic |
| Staff redeem | Existing pending redemptions remain valid (by design for MVP) |
| Dashboard grid | Shows **all** rewards (active + inactive), visually distinct |

---

## 6. Build order (execution sequence)

1. Backend: PIN + `restaurantId` ownership + validation + milestone block on deactivate.
2. Reusable **RewardFormModal** (create + edit).
3. Wire **create** → POST → append to `rewardsState`.
4. Wire **edit** → PATCH → merge into `rewardsState`.
5. Wire **activate/deactivate** → PATCH → update card.
6. Manual verification: wallet list, milestone edge case, invalid PIN.
7. Polish: empty state, disabled states, success feedback (toast/banner).

---

## 7. Acceptance criteria (definition of done)

- [ ] Owner creates a reward from UI; card appears without full page reload.
- [ ] Owner edits name/description/points; persists after refresh (re-login + dashboard load).
- [ ] Owner deactivates/reactivates; customer wallet only lists active rewards.
- [ ] APIs reject bad input and wrong PIN; reward id must belong to restaurant.
- [ ] Deactivating milestone-linked reward returns **clear, safe error**.
- [ ] No new console errors; **lint clean** on touched files.
- [ ] `npm run build` passes.

---

## 8. Out of scope (MVP)

- Hard delete of rewards.
- Auto-clearing `milestoneRewardId` when deactivating (phase 2 / explicit confirmation flow).
- “Mark as milestone reward” inside modal (milestone stays in **Program Builder** per current product split).

---

## 9. Your confirmation

Please reply with:

- **Approved** — implement exactly §3–§7 above, or  
- **Changes** — bullet edits (e.g. PIN in body vs query, use DELETE vs PATCH only).

After approval, implementation will produce the code changes and a short **click-by-click verification script** (separate from this file unless you want it appended here).
