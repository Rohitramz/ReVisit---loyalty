import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import {
  computeRawMetrics,
  scoreAndSegmentAll,
  type SegmentName,
  SEGMENT_NAMES,
} from "@/lib/segmentation"

function scoreBracketLabel(score: number | null): string {
  if (score === null) return "Not scored"
  if (score >= 80) return "80-100 (Champions)"
  if (score >= 60) return "60-79 (Loyal)"
  if (score >= 40) return "40-59 (Promising)"
  if (score >= 20) return "20-39 (Needs Attention)"
  return "0-19 (Dormant)"
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ "restaurant-id": string }> }
) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")
    const q = (searchParams.get("q") ?? "").trim().toLowerCase()
    const segment = searchParams.get("segment") ?? ""
    const highValue = searchParams.get("highValue") === "1"
    const highValueThreshold = 250

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return new NextResponse("Restaurant not found", { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) return new NextResponse("Incorrect PIN", { status: 401 })

    const memberships = await prisma.membership.findMany({
      where: { restaurantId },
      include: {
        user: true,
        transactions: {
          where: { type: "EARN" },
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!memberships || memberships.length === 0) {
      return new NextResponse("No customer data available", { status: 404 })
    }

    const now = new Date()

    const allRaw = memberships.map((m) =>
      computeRawMetrics(
        m.id,
        now,
        m.transactions.map((t) => ({ billAmount: t.billAmount, createdAt: t.createdAt }))
      )
    )
    const scored = scoreAndSegmentAll(allRaw)
    const scoreMap = new Map(scored.map((s) => [s.id, s]))

    const filtered = memberships.filter((m) => {
      const name = String(m.user.name ?? "").toLowerCase()
      const phone = String(m.user.phoneNumber ?? "").toLowerCase()
      if (q && !name.includes(q) && !phone.includes(q)) return false

      const sc = scoreMap.get(m.id)
      if (segment && sc?.segment !== segment) return false

      const lifetime = m.lifetimePointsEarned ?? 0
      if (highValue && lifetime < highValueThreshold) return false

      return true
    })

    const headers = new Headers()
    headers.set("Content-Type", "text/csv; charset=utf-8")
    headers.set(
      "Content-Disposition",
      `attachment; filename="customers_${restaurantId}_${now.toISOString().split("T")[0]}.csv"`
    )

    if (filtered.length === 0) {
      const empty = [
        ["Customer Name", "Phone", "Segment", "Health Score", "Score Bracket", "Lifetime Pts", "Balance", "Visits", "Last Visit", "Days Since", "Visits 90d", "Spend 90d"],
        ["No rows match current filters — adjust filters and try again.", "", "", "", "", "", "", "", "", "", "", ""],
      ]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n")
      return new NextResponse(empty, { status: 200, headers })
    }

    const csvRows: string[][] = [
      [
        "Customer Name",
        "Phone Number",
        "Joined Date",
        "Segment",
        "Health Score",
        "Score Bracket",
        "Tier Points",
        "Current Balance",
        "Total Visits",
        "Avg Bill Amount",
        "Last Visit Date",
        "Days Since Last Visit",
        "Visits Last 90 Days",
        "Spend Last 90 Days",
      ],
    ]

    for (const m of filtered) {
      const sc = scoreMap.get(m.id)
      const visitCount = m.transactions.length
      const totalSpent = m.transactions.reduce((acc, tx) => acc + tx.billAmount, 0)
      const avgBill = visitCount > 0 ? (totalSpent / visitCount).toFixed(2) : "0.00"
      const lastVisit = m.transactions.length > 0 ? m.transactions[0].createdAt : null
      const lastVisitStr = lastVisit ? lastVisit.toISOString().split("T")[0] : "Never"
      const daysSinceStr = sc?.raw.recencyDays != null ? String(sc.raw.recencyDays) : "N/A"

      csvRows.push([
        m.user.name || "Unknown",
        m.user.phoneNumber,
        m.createdAt.toISOString().split("T")[0],
        sc?.segment ?? "New",
        sc?.healthScore != null ? String(sc.healthScore) : "—",
        scoreBracketLabel(sc?.healthScore ?? null),
        String(m.lifetimePointsEarned),
        String(m.pointsBalance),
        visitCount.toString(),
        avgBill,
        lastVisitStr,
        daysSinceStr,
        String(sc?.raw.frequency90d ?? 0),
        String(Math.round(sc?.raw.monetary90d ?? 0)),
      ])
    }

    const csvContent = csvRows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    return new NextResponse(csvContent, { status: 200, headers })
  } catch (error: unknown) {
    console.error("Export Error:", error)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}
