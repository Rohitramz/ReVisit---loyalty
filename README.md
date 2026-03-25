# ReVisit — Loyalty MVP

Next.js + Prisma loyalty MVP with:
- Owner dashboard (segmentation + feedback analytics)
- Customer wallet app
- Staff portal

## Local dev

### 1) Install

```bash
npm install
```

### 2) Configure env

Create a `.env` file in the repo root (see `.env.example`):

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DB?sslmode=require"
```

### 3) Migrate + seed

```bash
npx prisma generate
npx prisma migrate deploy
npm run seed
```

### 4) Run

```bash
npm run dev
```

## Deployment

See `DEPLOYMENT.md` for Vercel + Postgres instructions.
