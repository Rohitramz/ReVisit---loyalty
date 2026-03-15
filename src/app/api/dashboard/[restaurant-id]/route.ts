import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { getTierConfig } from "@/lib/tiers"

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  try {
    const restaurantId = (await params)["restaurant-id"]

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
        menuItems: true
      }
    })

    if (!restaurant) {
      return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    }

    const now = new Date()
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)

    // ─── 1. Summary KPIs ──────────────────────────────────────────────────────────
    let totalPointsIssued = 0
    let totalRedemptions = await prisma.redemption.count({
        where: { reward: { restaurantId }, status: "COMPLETED" }
    })
    
    let activeThisMonth = 0
    let sumBillAmount = 0
    let earnTxCount = 0

    let thisMonthBills = 0
    let lastMonthBills = 0

    // For Feedback
    let feedbackCount = 0
    let sumFood = 0, sumService = 0, sumAmbience = 0, sumValue = 0, sumOverall = 0
    const dishMentions: Record<string, { count: number, totalRating: number, totalBill: number }> = {}
    const starDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }

    // For Retention
    let healthyCount = 0
    let atRiskCount = 0
    let churnedCount = 0
    let newThisMonthCount = 0

    // For Tiers
    const tierCounts: Record<string, number> = {}
    const tierConfig = getTierConfig((restaurant as any).tierConfig)

    // For Trends
    const visitsByDay: Record<string, number> = {}
    const newMembersByDay: Record<string, number> = {}
    const newVsReturningVisits: Record<string, { new: number, returning: number }> = {} // Inspiration UI addition

    // Initialize last 30 days
    for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
        const dateStr = d.toISOString().split('T')[0]
        visitsByDay[dateStr] = 0
        newMembersByDay[dateStr] = 0
        newVsReturningVisits[dateStr] = { new: 0, returning: 0 }
    }


    restaurant.memberships.forEach(membership => {
        // Tiers
        let currentTier = tierConfig[0].name
        for (const t of [...tierConfig].reverse()) {
            if ((membership as any).lifetimePointsEarned >= t.minPoints) {
                currentTier = t.name
                break
            }
        }
        tierCounts[currentTier] = (tierCounts[currentTier] || 0) + 1

        // New members
        if (membership.createdAt >= thirtyDaysAgo) {
            newThisMonthCount++
            const dateStr = membership.createdAt.toISOString().split('T')[0]
            if (newMembersByDay[dateStr] !== undefined) newMembersByDay[dateStr]++
        }

        const earnTxs = membership.transactions.filter(t => t.type === "EARN").sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime())
        
        if (earnTxs.length > 0) {
            const lastVisit = earnTxs[0].createdAt
            if (lastVisit >= thirtyDaysAgo) {
                activeThisMonth++
            }
            
            // Retention Logic
            const daysSinceLastVisit = (now.getTime() - lastVisit.getTime()) / (1000 * 3600 * 24)
            if (daysSinceLastVisit <= 20) healthyCount++
            else if (daysSinceLastVisit <= 60) atRiskCount++
            else churnedCount++
        } else {
            // Never visited since joining
            churnedCount++
        }

        // Process all transactions
        membership.transactions.forEach(tx => {
            if (tx.type === "EARN") {
                totalPointsIssued += tx.pointsAwarded
                sumBillAmount += tx.billAmount
                earnTxCount++

                if (tx.createdAt >= thirtyDaysAgo) {
                    thisMonthBills += tx.billAmount
                    const dateStr = tx.createdAt.toISOString().split('T')[0]
                    if (visitsByDay[dateStr] !== undefined) {
                        visitsByDay[dateStr]++
                        
                        // New vs Returning visit logic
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
                
                // Feedback Processing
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
                    } catch (e) {}
                }
            }
        })
    })

    const totalMembers = restaurant.memberships.length
    const avgBillSize = earnTxCount > 0 ? (sumBillAmount / earnTxCount) : 0
    const avgVisitsPerMember = totalMembers > 0 ? (earnTxCount / totalMembers) : 0
    
    let billChangePercent = 0
    if (lastMonthBills > 0) {
        billChangePercent = ((thisMonthBills - lastMonthBills) / lastMonthBills) * 100
    }

    const tierBreakdown = Object.entries(tierCounts).map(([tierName, count]) => ({
        tierName,
        count,
        percentage: totalMembers > 0 ? (count / totalMembers) * 100 : 0
    }))

    // Feedback Avgs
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

    // Process Dishes
    const dishStats = Object.entries(dishMentions).map(([id, stats]) => {
        const menuItem = restaurant.menuItems.find(m => m.id === id)
        const avgRating = stats.totalRating / stats.count
        const avgBill = stats.totalBill / stats.count
        return {
            id,
            name: menuItem?.name || 'Unknown',
            category: menuItem?.category || 'Other',
            mentions: stats.count,
            avgRatingWhenMentioned: avgRating,
            avgBillWhenOrdered: avgBill
        }
    })

    fbSummary.topDishes = [...dishStats].sort((a,b) => b.mentions - a.mentions).slice(0, 10)
    fbSummary.underperformers = dishStats.filter(d => d.mentions > 2 && d.avgRatingWhenMentioned < fbSummary.avgOverall).sort((a,b) => a.avgRatingWhenMentioned - b.avgRatingWhenMentioned).slice(0, 5)
    fbSummary.topEarnerDishes = [...dishStats].sort((a,b) => b.avgBillWhenOrdered - a.avgBillWhenOrdered).slice(0, 5)


    // Trends Arrays
    const trendData = Object.keys(visitsByDay).sort().map(date => ({
        date,
        visits: visitsByDay[date],
        newMembers: newMembersByDay[date],
        newVisits: newVsReturningVisits[date].new,
        returningVisits: newVsReturningVisits[date].returning
    }))


    // Mock Benchmarks (Usually queries entire DB, mocking for MVP speed)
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
        summary: {
            totalMembers,
            activeThisMonth,
            totalPointsIssued,
            totalRedemptions,
            avgBillSize,
            avgVisitsPerMember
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
            healthy: healthyCount,
            atRisk: atRiskCount,
            churned: churnedCount,
            newThisMonth: newThisMonthCount
        },
        customers: restaurant.memberships.slice(0, 50).map((m: any) => {
            const lastVisit = m.transactions.length > 0 ? new Date(Math.max(...m.transactions.map((t: any) => t.createdAt.getTime()))) : null;
            const daysSinceLastVisit = lastVisit ? Math.floor((new Date().getTime() - lastVisit.getTime()) / (1000 * 3600 * 24)) : Infinity;
            
            let status = "Healthy";
            if (daysSinceLastVisit > 90) status = "Churned";
            else if (daysSinceLastVisit > 30) status = "At Risk";

            let currentTier = tierConfig[0].name;
            const lifetimePoints = m.lifetimePointsEarned || m.pointsBalance;
            for (const t of [...tierConfig].reverse()) {
                if (lifetimePoints >= t.minPoints) {
                    currentTier = t.name;
                    break;
                }
            }
            
            return {
                id: m.id,
                name: m.user?.name || "Anonymous",
                phone: m.user?.phoneNumber || "",
                tier: currentTier,
                points: m.pointsBalance,
                lifetimePoints: lifetimePoints,
                status,
                joinedAt: m.createdAt
            }
        }),
        rewards: restaurant.rewards,
        feedbackSummary: fbSummary,
        benchmarks
    })



  } catch (error: any) {
    console.error("Dashboard API Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
