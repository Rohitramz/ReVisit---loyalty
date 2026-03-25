const { PrismaClient } = require("@prisma/client")

async function main() {
  const prisma = new PrismaClient()
  try {
    const rows = await prisma.transaction.findMany({
      where: { hasFeedback: true, feedbackData: { not: null } },
      select: { id: true, feedbackData: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    })

    const counts = {}
    for (const r of rows) {
      let fb = null
      try {
        fb = JSON.parse(r.feedbackData ?? "null")
      } catch {}
      const mode = fb?.feedbackMode ?? "UNKNOWN"
      counts[mode] = (counts[mode] ?? 0) + 1
    }

    console.log(JSON.stringify({ distinctModes: counts, sampleCount: rows.length }))
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

