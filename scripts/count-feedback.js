const { PrismaClient } = require("@prisma/client")

async function main() {
  const prisma = new PrismaClient()
  try {
    const rows = await prisma.transaction.findMany({
      where: { hasFeedback: true, feedbackData: { not: null } },
      select: { id: true, createdAt: true, membershipId: true, feedbackData: true },
    })

    const enhanced = rows.filter((r) => {
      try {
        const fb = JSON.parse(r.feedbackData ?? "null")
        return fb?.feedbackMode === "ENHANCED"
      } catch {
        return false
      }
    }).length

    console.log(
      JSON.stringify({
        totalFeedbackTx: rows.length,
        enhancedFeedbackTx: enhanced,
      })
    )
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

