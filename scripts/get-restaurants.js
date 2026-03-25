const { PrismaClient } = require("@prisma/client")

async function main() {
  const prisma = new PrismaClient()
  try {
    const rows = await prisma.restaurant.findMany({ select: { id: true, name: true } })
    console.log(JSON.stringify(rows))
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

