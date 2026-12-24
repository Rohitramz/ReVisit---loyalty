import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { getTierConfig } from "@/lib/tiers"
import {
  computeRawMetrics,
  scoreAndSegmentAll,
  buildScoreDistribution,
  SEGMENT_NAMES,
  SEGMENT_ORDER,
  type SegmentName,
} from "@/lib/segmentation"

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        memberships: {
          include: {
            user: true,
            transactions: true
          }
        },
        rewards: true,
        menuItems: true,
        offers: true
      }
    })

    if (!restaurant) {
      return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    }

    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    const now = new Date()
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)

    // ─── 1. Summary KPIs ────────────────────────────────────────
    let totalPointsIssued = 0
    let totalRedemptions = await prisma.redemption.count({
        where: { reward: { restaurantId }, status: "COMPLETED" }
    })
    
    let activeThisMonth = 0
    let sumBillAmount = 0
    let earnTxCount = 0
    let thisMonthBills = 0
    let lastMonthBills = 0

    let feedbackCount = 0
    let sumFood = 0, sumService = 0, sumAmbience = 0, sumValue = 0, sumOverall = 0
    const dishMentions: Record<string, { count: number, totalRating: number, totalBill: number }> = {}
    const starDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }

    let newThisMonthCount = 0
    const tierCounts: Record<string, number> = {}
    const tierConfig = getTierConfig((restaurant as any).tierConfig)

    const visitsByDay: Record<string, number> = {}
    const newMembersByDay: Record<string, number> = {}
    const newVsReturningVisits: Record<string, { new: number, returning: number }> = {}

    for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
        const dateStr = d.toISOString().split('T')[0]
        visitsByDay[dateStr] = 0
        newMembersByDay[dateStr] = 0
        newVsReturningVisits[dateStr] = { new: 0, returning: 0 }
    }

    // ─── 2. Build raw metrics + tier for every member ───────────
    const rawMetricsAll = restaurant.memberships.map((m) => {
      const earnTxs = m.transactions
        .filter((t) => t.type === "EARN")
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      return {
        membership: m,
        earnTxs,
        raw: computeRawMetrics(
          m.id,
          now,
          earnTxs.map((t) => ({ billAmount: t.billAmount, createdAt: t.createdAt }))
        ),
      }
    })

    // Precompute lightweight EARN transaction lists for historical snapshots.
    // This avoids re-mapping transactions repeatedly inside the snapshot loop.
    const earnTransactionsByMember = rawMetricsAll.map(({ membership, earnTxs }) => ({
      id: membership.id,
      earnTransactions: earnTxs.map((t: any) => ({ billAmount: t.billAmount, createdAt: t.createdAt })),
    }))

    const allRaw = rawMetricsAll.map((r) => r.raw)
    const scored = scoreAndSegmentAll(allRaw)
    const scoreMap = new Map(scored.map((s) => [s.id, s]))

    // ─── 3. Process each membership for summary stats ───────────
    for (const { membership, earnTxs } of rawMetricsAll) {
      let currentTier = tierConfig[0].name
      for (const t of [...tierConfig].reverse()) {
        if ((membership as any).lifetimePointsEarned >= t.minPoints) {
          currentTier = t.name
          break
        }
      }
      tierCounts[currentTier] = (tierCounts[currentTier] || 0) + 1

      if (membership.createdAt >= thirtyDaysAgo) {
        newThisMonthCount++
        const dateStr = membership.createdAt.toISOString().split('T')[0]
        if (newMembersByDay[dateStr] !== undefined) newMembersByDay[dateStr]++
      }

      if (earnTxs.length > 0) {
        const lastVisit = earnTxs[0].createdAt
        if (lastVisit >= thirtyDaysAgo) activeThisMonth++
      }

      membership.transactions.forEach((tx) => {
        if (tx.type === "EARN") {
          totalPointsIssued += tx.pointsAwarded
          sumBillAmount += tx.billAmount
          earnTxCount++

          if (tx.createdAt >= thirtyDaysAgo) {
            thisMonthBills += tx.billAmount
            const dateStr = tx.createdAt.toISOString().split('T')[0]
            if (visitsByDay[dateStr] !== undefined) {
              visitsByDay[dateStr]++
              const isFirstVisit = (tx.id === earnTxs[earnTxs.length - 1].id)
              if (isFirstVisit) {
                newVsReturningVisits[dateStr].new++
              } else {
                newVsReturningVisits[dateStr].returning++
              }
            }
          } else if (tx.createdAt >= sixtyDaysAgo && tx.createdAt < thirtyDaysAgo) {
            lastMonthBills += tx.billAmount
          }

          const ctx = tx as any
          if (ctx.hasFeedback && ctx.feedbackData) {
            try {
              const fb = JSON.parse(ctx.feedbackData)
              feedbackCount++
              sumFood += fb.ratings.food || 0
              sumService += fb.ratings.service || 0
              sumAmbience += fb.ratings.ambience || 0
              sumValue += fb.ratings.value || 0
              const overall = fb.overallRating || 0
              sumOverall += overall
              const starKey = Math.max(1, Math.min(5, Math.round(overall))) as keyof typeof starDistribution
              starDistribution[starKey]++
              if (ctx.favoriteDishIds) {
                ctx.favoriteDishIds.split(",").forEach((id: string) => {
                  if (!dishMentions[id]) dishMentions[id] = { count: 0, totalRating: 0, totalBill: 0 }
                  dishMentions[id].count++
                  dishMentions[id].totalRating += overall
                  dishMentions[id].totalBill += ctx.billAmount
                })
              }
            } catch {}
          }
        }
      })
    }

    const totalMembers = restaurant.memberships.length
    const avgBillSize = earnTxCount > 0 ? (sumBillAmount / earnTxCount) : 0
    const avgVisitsPerMember = totalMembers > 0 ? (earnTxCount / totalMembers) : 0
    let billChangePercent = 0
    if (lastMonthBills > 0) billChangePercent = ((thisMonthBills - lastMonthBills) / lastMonthBills) * 100

    const tierBreakdown = Object.entries(tierCounts).map(([tierName, count]) => ({
      tierName,
      count,
      percentage: totalMembers > 0 ? (count / totalMembers) * 100 : 0
    }))

    // ─── 4. Build customer list with new scoring ────────────────
    const customers = rawMetricsAll.map(({ membership: m, earnTxs }) => {
      const sc = scoreMap.get(m.id)
      let currentTier = tierConfig[0].name
      const lifetimePoints = m.lifetimePointsEarned ?? (m as any).pointsBalance
      for (const t of [...tierConfig].reverse()) {
        if (lifetimePoints >= t.minPoints) {
          currentTier = t.name
          break
        }
      }
      const lastVisit = earnTxs.length > 0 ? earnTxs[0].createdAt : null
      return {
        id: m.id,
        name: (m as any).user?.name || "Anonymous",
        phone: (m as any).user?.phoneNumber || "",
        tier: currentTier,
        points: m.pointsBalance,
        lifetimePoints,
        segment: sc?.segment ?? "New",
        healthScore: sc?.healthScore ?? null,
        percentiles: sc?.percentiles ?? null,
        joinedAt: m.createdAt,
        lastVisitAt: lastVisit ? lastVisit.toISOString() : null,
        daysSinceLastVisit: sc?.raw.recencyDays ?? null,
        visitsLast90Days: sc?.raw.frequency90d ?? 0,
        monetary90d: sc?.raw.monetary90d ?? 0,
        totalVisits: sc?.raw.totalVisits ?? 0,
      }
    })

    // ─── 5. Build new segmentation summary ──────────────────────
    const segmentCounts: Record<SegmentName, number> = {} as any
    for (const name of SEGMENT_NAMES) segmentCounts[name] = 0
    for (const c of customers) segmentCounts[c.segment as SegmentName] = (segmentCounts[c.segment as SegmentName] || 0) + 1

    const segmentBreakdown = SEGMENT_NAMES.map((name) => ({
      name,
      count: segmentCounts[name],
      percentage: totalMembers > 0 ? (segmentCounts[name] / totalMembers) * 100 : 0,
      order: SEGMENT_ORDER[name],
    }))

    const scoreDistribution = buildScoreDistribution(scored)

    const scoredWithHealth = scored.filter((s) => s.healthScore !== null)
    const avgHealthScore = scoredWithHealth.length > 0
      ? Math.round(scoredWithHealth.reduce((sum, s) => sum + (s.healthScore ?? 0), 0) / scoredWithHealth.length)
      : null

    const needsAttentionCount = segmentCounts["Needs Attention"] + segmentCounts["Dormant"]

    const atRiskRevenue = customers
      .filter((c) => c.segment === "Needs Attention" || c.segment === "Dormant")
      .reduce((sum, c) => sum + c.monetary90d, 0)

    // ─── 5A. Health Score trend over time ───────────────────────
    // We compute snapshots for the last 120 days, stepping every ~30 days.
    // For each snapshot, we recompute percentile scores against the restaurant population as-of that time.
    const snapshotOffsetsDays = [120, 90, 60, 30, 0]
    const healthScoreTrendPoints = snapshotOffsetsDays.map((offsetDays) => {
      const snapshotNow = new Date(now.getTime() - offsetDays * 24 * 60 * 60 * 1000)
      const snapshotRaw = earnTransactionsByMember.map((m) =>
        computeRawMetrics(m.id, snapshotNow, m.earnTransactions)
      )
      const snapshotScored = scoreAndSegmentAll(snapshotRaw)

      const snapshotSegmentCounts: Record<SegmentName, number> = {} as any
      for (const name of SEGMENT_NAMES) snapshotSegmentCounts[name] = 0
      for (const sc of snapshotScored) {
        snapshotSegmentCounts[sc.segment] = (snapshotSegmentCounts[sc.segment] || 0) + 1
      }

      const snapshotScoredWithHealth = snapshotScored.filter((s) => s.healthScore !== null)
      const snapshotAvg =
        snapshotScoredWithHealth.length > 0
          ? Math.round(
              snapshotScoredWithHealth.reduce((sum, s) => sum + (s.healthScore ?? 0), 0) /
                snapshotScoredWithHealth.length
            )
          : null

      const snapshotNeedsAttention =
        snapshotSegmentCounts["Needs Attention"] + snapshotSegmentCounts["Dormant"]

      const snapshotLabel = snapshotNow.toISOString().split("T")[0]
      return {
        date: snapshotLabel,
        avgHealthScore: snapshotAvg,
        needsAttentionCount: snapshotNeedsAttention,
      }
    })
    const oldest = healthScoreTrendPoints[0]
    const newest = healthScoreTrendPoints[healthScoreTrendPoints.length - 1]
    const deltaAvg =
      (newest.avgHealthScore ?? null) != null && (oldest.avgHealthScore ?? null) != null
        ? (newest.avgHealthScore as number) - (oldest.avgHealthScore as number)
        : null

    const deltaNeedsAttention = newest.needsAttentionCount - oldest.needsAttentionCount

    const deltaThreshold = 3
    const direction =
      deltaAvg == null
        ? "stable"
        : deltaAvg >= deltaThreshold
          ? "improving"
          : deltaAvg <= -deltaThreshold
            ? "worsening"
            : "stable"
    const segmentationSummary = {
      totalMembers,
      avgHealthScore,
      segmentBreakdown,
      scoreDistribution,
      needsAttentionCount,
      revenueAtRisk: Math.round(atRiskRevenue),
      healthScoreTrend: {
        points: healthScoreTrendPoints,
        direction,
        deltaAvg,
        deltaNeedsAttention,
      },
    }

    // ─── 6. Feedback summary ────────────────────────────────────
    const responseRate = earnTxCount > 0 ? (feedbackCount / earnTxCount) * 100 : 0
    const fbSummary = {
      totalResponses: feedbackCount,
      responseRate,
      avgFood: feedbackCount > 0 ? sumFood / feedbackCount : 0,
      avgService: feedbackCount > 0 ? sumService / feedbackCount : 0,
      avgAmbience: feedbackCount > 0 ? sumAmbience / feedbackCount : 0,
      avgValue: feedbackCount > 0 ? sumValue / feedbackCount : 0,
      avgOverall: feedbackCount > 0 ? sumOverall / feedbackCount : 0,
      ratingDistribution: Object.entries(starDistribution).map(([stars, count]) => ({ stars: Number(stars), count })),
      topDishes: [] as any[],
      underperformers: [] as any[],
      topEarnerDishes: [] as any[]
    }

    const dishStats = Object.entries(dishMentions).map(([id, stats]) => {
      const menuItem = restaurant.menuItems.find((mi) => mi.id === id)
      const avgRating = stats.totalRating / stats.count
      const avgBill = stats.totalBill / stats.count
      return { id, name: menuItem?.name || 'Unknown', category: menuItem?.category || 'Other', mentions: stats.count, avgRatingWhenMentioned: avgRating, avgBillWhenOrdered: avgBill }
    })
    fbSummary.topDishes = [...dishStats].sort((a, b) => b.mentions - a.mentions).slice(0, 10)
    fbSummary.underperformers = dishStats.filter((d) => d.mentions > 2 && d.avgRatingWhenMentioned < fbSummary.avgOverall).sort((a, b) => a.avgRatingWhenMentioned - b.avgRatingWhenMentioned).slice(0, 5)
    fbSummary.topEarnerDishes = [...dishStats].sort((a, b) => b.avgBillWhenOrdered - a.avgBillWhenOrdered).slice(0, 5)

    const trendData = Object.keys(visitsByDay).sort().map((date) => ({
      date,
      visits: visitsByDay[date],
      newMembers: newMembersByDay[date],
      newVisits: newVsReturningVisits[date].new,
      returningVisits: newVsReturningVisits[date].returning
    }))

    const benchmarks = {
      platformAvgFood: 4.2,
      platformAvgService: 4.0,
      platformAvgAmbience: 4.3,
      platformAvgValue: 3.9,
      platformAvgBillSize: 450,
      platformAvgVisitFrequency: 1.8
    }

    return NextResponse.json({
      success: true,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        pointsPerCurrencyUnit: restaurant.pointsPerCurrencyUnit,
        currencyUnit: restaurant.currencyUnit,
        welcomeBonus: restaurant.welcomeBonus,
        bonusExpiryDays: restaurant.bonusExpiryDays,
        tierConfig: (restaurant as any).tierConfig ?? null,
        milestoneEvery: (restaurant as any).milestoneEvery ?? null,
        milestoneRewardId: (restaurant as any).milestoneRewardId ?? null,
      },
      summary: {
        totalMembers,
        activeThisMonth,
        totalPointsIssued,
        totalRedemptions,
        avgBillSize,
        avgVisitsPerMember
      },
      segments: {
        rfm: segmentBreakdown,
      },
      tierBreakdown,
      revenueProxy: {
        totalBillsProxied: sumBillAmount,
        thisMonthBills,
        lastMonthBills,
        billChangePercent
      },
      trends: trendData,
      retention: {
        newThisMonth: newThisMonthCount
      },
      segmentationSummary,
      customers,
      rewards: restaurant.rewards,
      offers: restaurant.offers,
      feedbackSummary: fbSummary,
      benchmarks
    })

  } catch (error: any) {
    console.error("Dashboard API Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
