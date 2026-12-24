if (process.env.VERCEL && process.env.REVISIT_SAMPLE_DB !== "confirmed") {
  console.error(
    "Configure a dedicated empty PostgreSQL database in DATABASE_URL, then set REVISIT_SAMPLE_DB=confirmed for the same deployment environment.",
  );
  process.exit(1);
}
