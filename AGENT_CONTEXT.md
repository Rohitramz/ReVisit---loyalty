# ReVisit (Loyalty MVP) — AI Agent Context Document

*This document is designed to provide comprehensive context, rules, and scope for any future AI agent assisting with this codebase.*

## 1. Project Overview & Intent
- **Name:** ReVisit (formerly "Loyalty MVP")
- **Goal:** A multi-tenant loyalty and points platform for restaurants to retain customers.
- **Key Portals / Interfaces:**
  - **Customer Web App** (`/c/*`): Mobile-first web app where customers track points, view their membership tiers, rate their visits, and redeem rewards.
  - **Staff Portal** (`/staff/*`): Interface for restaurant staff to award points to customers based on their bills and process reward redemptions.
  - **Analytics Dashboard** (`/dashboard/*`): PIN-protected admin panel for restaurant owners to view CRM data, segmented customer analytics, feedback intelligence, menu optimization, and retention risks.

## 2. Tech Stack & Architecture
- **Framework:** Next.js 16.1 (using App Router)
- **Styling:** TailwindCSS v4 with Lucide React for icons.
- **Database:** SQLite (`dev.db`) using Prisma ORM.

## 3. Database Schema Overview (Prisma Models)
- **Restaurant**: Core entity storing configuration (`pointsPerCurrencyUnit`, `currencyUnit`, tier structure, milestone rules, dashboard PIN).
- **User**: The end-customer, identified primarily by `phoneNumber`.
- **Membership**: The specific relation between a `User` and a `Restaurant`. Tracks total `pointsBalance` and `lifetimePointsEarned` (used for calculating Tier status like Silver/Gold).
- **Transaction**: Records every time points are manipulated. Types include `EARN`, `BONUS`, `EXPIRE`, `MILESTONE`. It also holds **Feedback Data** (multi-dish ratings and overall visit rating).
- **Reward** & **Redemption**: Defines available rewards and tracks when a customer actually claims one.
- **MenuItem**: Specific dishes from the restaurant that can be rated by customers in the feedback flow.

## 4. Current State & Recent Work
- **Dashboard API Integration:** Recently resolved errors with PIN-protected access to the `/api/dashboard/*` routes. The dashboard now aggregates CRM, Feedback, and Menus.
- **Premium UI Overhaul:**
  - **Design Ethos:** The app moved from generic backgrounds to a "premium, warm, modern mobile-first" aesthetic.
  - **Backgrounds:** Smooth, multi-stop sunrise gradients in `globals.css` (no dot patterns).
  - **Customer Home (`/c/home`):** Features personalized greetings, a horizontal slider for "My Memberships" (large immersive cards with tier badges), and a "Curated for You" slider.
  - **Wallet Page (`/c/[restaurant-id]`):** Features a bold "Points Hero Card" displaying current points, Tier badge (e.g., "Gold Member"), progress bar to the next tier, recent point activity, and CTAs to Earn/Redeem.
- **Enhanced Feedback System:** Customers can rate multiple dishes and provide detailed feedback in exchange for bonus points.

## 5. Future Plan & Scope
- **Finalize Dashboard:** Replace placeholders (like the "Coming Soon" Messaging/Marketing section) with actual implementations.
- **Scale Up:** As the MVP matures, eventual migration from SQLite to PostgreSQL (or similar) will be required. 
- **Authentication:** Currently relies on phone numbers and simple PINs; a more robust auth solution might be added later.
- **Refinement:** Continue enhancing the automated tier system and milestone tracking.

## 6. Core Rules & Conventions for Agents
1. **Naming:** Always refer to the platform as **"ReVisit"**. Use **"My Memberships"** for user wallets (do not use "my connects").
2. **Design Standards:** 
   - STRICT adherence to the "premium, warm, mobile-first" directive for customer UI.
   - Use soft shadows, heavy border-radius (e.g., `rounded-3xl`), and horizontal scrolling (`snap-x`, `hide-scrollbar`) for lists of cards.
   - Do NOT use plain, flat, or generic colors. Use curated gradients and matching tier colors (Gold/Silver).
3. **App Router Structure:**
   - Keep customer-facing pages isolated under `app/c/`.
   - Keep restaurant owner analytics isolated under `app/dashboard/`.
   - APIs belong in `app/api/customer/`, `app/api/staff/`, and `app/api/dashboard/`.
4. **Data Mutations:** If altering Prisma schema, remember to provide instructions to run database migrations/pushes. Ensure backwards compatibility if adding properties to the `tierConfig` JSON.
