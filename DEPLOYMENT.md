# Deployment (Vercel + Postgres)

This project is deployed on **Vercel** and uses **Postgres** (recommended: Neon free tier).

## 1) Local setup (Postgres)

### Prerequisites
- Node.js + npm
- A Postgres database (Neon recommended)

### Environment variables
Create a `.env` file in the project root:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=require"
```

### Install & migrate

```bash
npm install
npx prisma generate
npx prisma migrate deploy
```

### Seed demo data

```bash
npm run seed
```

### Run

```bash
npm run dev
```

## 2) Vercel deployment

### Create the Vercel project
- Import the GitHub repo into Vercel

### Set environment variables (Vercel → Project → Settings → Environment Variables)
- `DATABASE_URL`

### Build command
Use:

```bash
npm run vercel-build
```

### Deploy
Trigger a deployment.

### Seed production DB
Run the seed script locally **against the production `DATABASE_URL`** (one-time for demos):

```bash
# Ensure your local .env points to the production DATABASE_URL
npm run seed
```

## 3) Notes
- Do **not** use SQLite (`prisma/dev.db`) for Vercel deployments.
- If you re-seed, restaurant IDs will change (CUID). Always copy the latest dashboard URL after seeding.

