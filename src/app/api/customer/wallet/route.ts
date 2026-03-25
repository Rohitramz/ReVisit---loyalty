import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getTierConfig, getCurrentTier, getNextTier } from '@/lib/tiers'
import { createMessage } from '@/lib/inbox'
import { parseOfferRules } from '@/lib/offer-rules'
import { urgencyLabel } from '@/lib/voucher-offers'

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

    const nowWall = new Date()
    if (membership) {
      await prisma.offerRedemption.updateMany({
        where: {
          membershipId: membership.id,
          status: "PENDING",
          expiresAt: { not: null, lt: nowWall },
        },
        data: { status: "EXPIRED" },
      })
    }

    const rewards = await prisma.reward.findMany({
        where: { restaurantId: restaurant.id, isActive: true },
        orderBy: { pointsCost: 'asc' }
    })

    // Active offers (voucher-style), excluding capacity-exhausted or member-maxed offers
    const rawOffers = await prisma.offer.findMany({
      where: {
        restaurantId: restaurant.id,
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
    })

    const now = new Date()
    const dateFiltered = rawOffers.filter((o) => {
      if (o.startsAt && o.startsAt > now) return false
      if (o.endsAt && o.endsAt < now) return false
      return true
    })

    let offers = dateFiltered
    if (dateFiltered.length > 0) {
      const offerIds = dateFiltered.map((o) => o.id)
      const totals = await prisma.offerRedemption.groupBy({
        by: ["offerId"],
        where: {
          offerId: { in: offerIds },
          status: { in: ["PENDING", "COMPLETED"] },
        },
        _count: { _all: true },
      })
      const totalMap = Object.fromEntries(totals.map((t) => [t.offerId, t._count._all]))

      let memberMap: Record<string, number> = {}
      if (membership) {
        const perMember = await prisma.offerRedemption.groupBy({
          by: ["offerId"],
          where: {
            offerId: { in: offerIds },
            membershipId: membership.id,
            status: { in: ["PENDING", "COMPLETED"] },
          },
          _count: { _all: true },
        })
        memberMap = Object.fromEntries(perMember.map((t) => [t.offerId, t._count._all]))
      }

      offers = dateFiltered
        .filter((o) => {
          const rules = parseOfferRules(o.rulesJson)
          if (membership) {
            const maxPer = rules.maxUsesPerMember ?? 1
            const m = memberMap[o.id] ?? 0
            if (m >= maxPer) return false
          }
          if (rules.maxUsesTotal != null) {
            const t = totalMap[o.id] ?? 0
            if (t >= rules.maxUsesTotal) return false
          }
          return true
        })
        .map((o) => {
          const rules = parseOfferRules(o.rulesJson)
          const used = totalMap[o.id] ?? 0
          const max = rules.maxUsesTotal
          const remaining = max != null ? Math.max(0, max - used) : null
          const u = urgencyLabel(remaining, max ?? null)
          return {
            ...o,
            walletUrgency: u,
            walletRemaining: remaining,
            walletMaxTotal: max ?? null,
          }
        })
    }

    const offerRedemptions = membership
      ? await prisma.offerRedemption.findMany({
          where: { membershipId: membership.id, status: "PENDING" },
          include: { offer: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : []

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

        // Inbox: "Expiring soon" message (deduped to max 1 per 24h per membership)
        if (expiringPoints > 0 && expiringDate) {
          const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
          const existing = await prisma.message.findFirst({
            where: {
              membershipId: membership.id,
              kind: "SYSTEM",
              title: { contains: "Expiring soon" },
              createdAt: { gt: dayAgo },
            },
          })
          if (!existing) {
            await createMessage({
              membershipId: membership.id,
              restaurantId: restaurant.id,
              kind: "SYSTEM",
              title: `Expiring soon — ${expiringPoints} points`,
              body: `You have ${expiringPoints} points that will expire by ${new Date(expiringDate).toLocaleDateString()}. Redeem a reward so you don’t lose them.`,
              ctaLabel: "Redeem rewards",
              ctaHref: `/c/${restaurant.id}`,
            })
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

    // Owner-configurable feedback bonuses (may not exist in generated Prisma types yet).
    const feedbackBonusRows = (await prisma.$queryRaw<
      Array<{ normalFeedbackBonusPoints: number | null; enhancedFeedbackBonusPoints: number | null }>
    >`
      SELECT 
        normalFeedbackBonusPoints as normalFeedbackBonusPoints,
        enhancedFeedbackBonusPoints as enhancedFeedbackBonusPoints
      FROM Restaurant
      WHERE id = ${restaurant.id}
    `) as any

    const feedbackBonus = feedbackBonusRows?.[0] ?? { normalFeedbackBonusPoints: 10, enhancedFeedbackBonusPoints: 15 }
    ;(restaurant as any).normalFeedbackBonusPoints = feedbackBonus.normalFeedbackBonusPoints ?? 10
    ;(restaurant as any).enhancedFeedbackBonusPoints = feedbackBonus.enhancedFeedbackBonusPoints ?? 15

    return NextResponse.json({ 
      success: true, 
      membership,
      restaurant,
      rewards,
      redemptions,
      offers,
      offerRedemptions,
      menuItems: restaurant.menuItems,
      expiringPoints,
      expiringDate,
      tierInfo,
      milestoneInfo
    }, { status: 200 })

  } catch (error: unknown) {
    console.error("Wallet Fetch Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
