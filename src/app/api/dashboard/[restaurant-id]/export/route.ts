import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ "restaurant-id": string }> }
) {
  try {
    const restaurantId = (await params)["restaurant-id"]

    const memberships = await prisma.membership.findMany({
      where: { restaurantId },
      include: {
        user: true,
        transactions: {
          where: { type: "EARN" },
          orderBy: { createdAt: "desc" }
        }
      }
    })

    if (!memberships || memberships.length === 0) {
        return new NextResponse("No customer data available", { status: 404 })
    }

    const now = new Date()
    
    // Setup CSV headers
    const csvRows = [
      ["Customer Name", "Phone Number", "Joined Date", "Tier Points", "Current Balance", "Total Visits", "Avg Bill Amount", "Last Visit Date", "Days Since Last Visit", "Status"]
    ]

    memberships.forEach(m => {
        const visitCount = m.transactions.length
        const totalSpent = m.transactions.reduce((acc, tx) => acc + tx.billAmount, 0)
        const avgBill = visitCount > 0 ? (totalSpent / visitCount).toFixed(2) : "0.00"
        
        let lastVisitStr = "Never"
        let daysSinceStr = "N/A"
        let status = "CHURNED"

        if (visitCount > 0) {
            const lastVisit = m.transactions[0].createdAt
            lastVisitStr = lastVisit.toISOString().split('T')[0]
            
            const daysSince = Math.floor((now.getTime() - lastVisit.getTime()) / (1000 * 3600 * 24))
            daysSinceStr = daysSince.toString()

            if (daysSince <= 20) status = "HEALTHY"
            else if (daysSince <= 60) status = "AT_RISK"
        }

        const joinedDateStr = m.createdAt.toISOString().split('T')[0]

        csvRows.push([
            m.user.name || "Unknown",
            m.user.phoneNumber,
            joinedDateStr,
            (m as any).lifetimePointsEarned.toString(),
            m.pointsBalance.toString(),
            visitCount.toString(),
            avgBill,
            lastVisitStr,
            daysSinceStr,
            status
        ])
    })

    const csvContent = csvRows.map(row => row.map(cell => `"${cell}"`).join(",")).join("\n")

    const headers = new Headers()
    headers.set("Content-Type", "text/csv")
    headers.set("Content-Disposition", `attachment; filename="customers_${restaurantId}_${now.toISOString().split('T')[0]}.csv"`)

    return new NextResponse(csvContent, {
        status: 200,
        headers
    })

  } catch (error: any) {
    console.error("Export Error:", error)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}
