import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getTierConfig, getCurrentTier, getNextTier } from '@/lib/tiers'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const userId = searchParams.get('userId')
  const restaurantId = searchParams.get('restaurantId')

  if (!userId || !restaurantId) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 })
  }

  try {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        menuItems: true
      }
    })
    
    if (!restaurant) throw new Error("No restaurant found")

    const membership = await prisma.membership.findUnique({
        where: { userId_restaurantId: { userId: userId, restaurantId: restaurant.id } },
        include: { restaurant: true, user: true }
    })

    const rewards = await prisma.reward.findMany({
        where: { restaurantId: restaurant.id, isActive: true },
        orderBy: { pointsCost: 'asc' }
    })

    const redemptions = membership ? await prisma.redemption.findMany({
        where: { membershipId: membership.id, status: "COMPLETED" },
        include: { reward: true },
        orderBy: { completedAt: 'desc' },
        take: 10
    }) : []
    
    // Check for expiring points
    let expiringPoints = 0
    let expiringDate: string | null = null
    if (membership) {
        const expiringTransactions = await prisma.transaction.findMany({
            where: {
                membershipId: membership.id,
                expiresAt: { not: null },
                isExpired: false
            },
            orderBy: { expiresAt: 'asc' }
        })
        
        const now = new Date()
        const nextWeek = new Date()
        nextWeek.setDate(now.getDate() + 7)
        
        // Show warning if expiring within 7 days
        for (const t of expiringTransactions) {
            if (t.expiresAt && t.expiresAt < nextWeek && t.expiresAt > now) {
                expiringPoints += t.pointsAwarded
                if (!expiringDate) expiringDate = t.expiresAt.toISOString()
            }
        }
    }

    // ─── TIER INFO ────────────────────────────────────────────────────────────
    const tiers = getTierConfig(restaurant.tierConfig)
    const lifetimePoints = membership?.lifetimePointsEarned ?? 0
    const currentTier = getCurrentTier(lifetimePoints, tiers)
    const nextTier = getNextTier(lifetimePoints, tiers)
    const tierInfo = {
      tiers,
      currentTier,
      nextTier,
      lifetimePoints,
      pointsToNextTier: nextTier ? nextTier.minPoints - lifetimePoints : 0
    }

    // ─── MILESTONE INFO ───────────────────────────────────────────────────────
    let milestoneInfo: {
      milestoneEvery: number
      currentVisitCount: number
      nextMilestoneIn: number
      milestoneRewardName: string | null
      pendingMilestoneCodes: string[]
    } | null = null

    if (membership && restaurant.milestoneEvery && restaurant.milestoneEvery > 0) {
      const visitCount = await prisma.transaction.count({
        where: { membershipId: membership.id, type: "EARN" }
      })

      const nextMilestoneIn = restaurant.milestoneEvery - (visitCount % restaurant.milestoneEvery)
      const nextMilestoneInActual = nextMilestoneIn === restaurant.milestoneEvery && visitCount > 0 ? 0 : nextMilestoneIn

      // Find the name of the milestone reward
      let milestoneRewardName: string | null = null
      if (restaurant.milestoneRewardId) {
        const mReward = await prisma.reward.findUnique({ where: { id: restaurant.milestoneRewardId } })
        milestoneRewardName = mReward?.name ?? null
      }

      // Find any pending milestone redemptions the customer hasn't used yet
      const pendingMilestones = await prisma.redemption.findMany({
        where: {
          membershipId: membership.id,
          status: "PENDING",
          ...(restaurant.milestoneRewardId ? { rewardId: restaurant.milestoneRewardId } : {})
        },
        select: { redemptionCode: true }
      })

      milestoneInfo = {
        milestoneEvery: restaurant.milestoneEvery,
        currentVisitCount: visitCount,
        nextMilestoneIn: nextMilestoneInActual,
        milestoneRewardName,
        pendingMilestoneCodes: pendingMilestones.map(r => r.redemptionCode)
      }
    }

    return NextResponse.json({ 
      success: true, 
      membership,
      restaurant,
      rewards,
      redemptions,
      menuItems: restaurant.menuItems,
      expiringPoints,
      expiringDate,
      tierInfo,
      milestoneInfo
    }, { status: 200 })

  } catch (error: any) {
    console.error("Wallet Fetch Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
