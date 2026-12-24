import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { getTierConfig, getCurrentTier, getNextTier } from "@/lib/tiers"
import { computeRawMetrics, scoreAndSegmentAll } from "@/lib/segmentation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ "restaurant-id": string; "membership-id": string }> }
) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const unwrapped = await params
    const restaurantId = unwrapped["restaurant-id"]
    const membershipId = unwrapped["membership-id"]

    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    })

    if (!restaurant) {
      return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    }

    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    const membership = await prisma.membership.findUnique({
      where: { id: membershipId },
      include: {
        user: true,
        restaurant: true,
        transactions: { orderBy: { createdAt: "desc" } },
        redemptions: {
          include: { reward: true },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    })

    if (!membership || membership.restaurantId !== restaurantId) {
      return NextResponse.json({ success: false, error: "Customer not found" }, { status: 404 })
    }

    const earnTxs = membership.transactions.filter((t) => t.type === "EARN")
    const lastVisit = earnTxs.length > 0 ? earnTxs[0].createdAt : null
    const totalVisits = earnTxs.length
    const totalSpent = earnTxs.reduce((acc, t) => acc + (t.billAmount || 0), 0)
    const avgBill = totalVisits > 0 ? totalSpent / totalVisits : 0

    const now = new Date()
    const raw = computeRawMetrics(
      membership.id,
      now,
      earnTxs.map((t) => ({ billAmount: t.billAmount, createdAt: t.createdAt }))
    )

    // Score this customer within the restaurant's entire population for accurate percentile
    const allMemberships = await prisma.membership.findMany({
      where: { restaurantId },
      include: {
        transactions: {
          where: { type: "EARN" },
          orderBy: { createdAt: "desc" },
        },
      },
    })

    const allRaw = allMemberships.map((m) =>
      computeRawMetrics(
        m.id,
        now,
        m.transactions.map((t) => ({ billAmount: t.billAmount, createdAt: t.createdAt }))
      )
    )

    const allScored = scoreAndSegmentAll(allRaw)
    const thisCustomer = allScored.find((s) => s.id === membership.id)

    const tiers = getTierConfig(membership.restaurant.tierConfig)
    const currentTier = getCurrentTier(membership.lifetimePointsEarned, tiers)
    const nextTier = getNextTier(membership.lifetimePointsEarned, tiers)
    const pointsToNextTier = nextTier ? Math.max(0, nextTier.minPoints - membership.lifetimePointsEarned) : 0
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const visitsLast30Days = earnTxs.filter((t) => t.createdAt >= thirtyDaysAgo).length

    let feedbackCount = 0
    let sumOverall = 0
    const recentFeedback: Array<{
      transactionId: string
      createdAt: Date
      overallRating: number
      ratings: any
      favoriteDishIds: string[]
    }> = []

    for (const tx of earnTxs.slice(0, 50)) {
      const ctx: any = tx
      if (ctx.hasFeedback && ctx.feedbackData) {
        try {
          const fb = JSON.parse(ctx.feedbackData)
          feedbackCount++
          const overall = Number(fb.overallRating || 0)
          sumOverall += overall
          recentFeedback.push({
            transactionId: tx.id,
            createdAt: tx.createdAt,
            overallRating: overall,
            ratings: fb.ratings ?? null,
            favoriteDishIds: Array.isArray(fb.favoriteDishIds) ? fb.favoriteDishIds : [],
          })
        } catch {}
      }
    }

    const avgOverallRating = feedbackCount > 0 ? sumOverall / feedbackCount : null

    return NextResponse.json({
      success: true,
      offers: await prisma.offer.findMany({where:{restaurantId,isActive:true}}),
      customer: {
        membershipId: membership.id,
        userId: membership.userId,
        restaurantId: membership.restaurantId,
        name: membership.user?.name ?? "Anonymous",
        phone: membership.user?.phoneNumber ?? "",
        joinedAt: membership.createdAt,
        pointsBalance: membership.pointsBalance,
        lifetimePointsEarned: membership.lifetimePointsEarned,
        tier: currentTier,
        nextTier: nextTier
          ? { name: nextTier.name, minPoints: nextTier.minPoints, multiplier: nextTier.multiplier }
          : null,
        pointsToNextTier,
        segmentation: {
          segment: thisCustomer?.segment ?? "New",
          healthScore: thisCustomer?.healthScore ?? null,
          percentiles: thisCustomer?.percentiles ?? null,
          recencyDays: raw.recencyDays,
          frequency90d: raw.frequency90d,
          monetary90d: raw.monetary90d,
        },
        stats: {
          totalVisits,
          lastVisit,
          recencyDays: raw.recencyDays,
          totalSpent,
          avgBill,
          visitsLast30Days,
          visitsLast90Days: raw.frequency90d,
        },
        feedback: {
          totalResponses: feedbackCount,
          avgOverallRating,
          recent: recentFeedback.slice(0, 10),
        },
        redemptions: membership.redemptions.map((r) => ({
          id: r.id,
          code: r.redemptionCode,
          status: r.status,
          createdAt: r.createdAt,
          completedAt: r.completedAt,
          reward: {
            id: r.reward.id,
            name: r.reward.name,
            pointsCost: r.cost ?? r.reward.pointsCost,
          },
        })),
        recentVisits: earnTxs.slice(0, 15).map((t) => ({
          id: t.id,
          createdAt: t.createdAt,
          billAmount: t.billAmount,
          pointsAwarded: t.pointsAwarded,
          hasFeedback: (t as any).hasFeedback ?? false,
        })),
      },
    })
  } catch (error: any) {
    console.error("Customer Profile API Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
