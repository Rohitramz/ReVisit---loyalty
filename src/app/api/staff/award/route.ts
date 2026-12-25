import {automatic} from "@/lib/journeys"
import {earn} from "@/lib/earn"
import {allow,denied,newCode} from "@/lib/review"
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getTierConfig, getCurrentTier } from '@/lib/tiers'
import { createMessage } from '@/lib/inbox'

// Generates a random 6-character alphanumeric code
function generateCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase()
}

export async function POST(req: Request) {
  if(!await allow(req,"staff"))return denied()
  try {
    const { phone, billAmount, restaurantId: reqRestaurantId } = await req.json()

    if (!phone || !Number.isFinite(billAmount) || billAmount <= 0 || billAmount > 1000000) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 })
    }

    // 1. Get the restaurant — use provided ID or fall back to first in DB
    const restaurant = await prisma.restaurant.findUnique({ where: { id: reqRestaurantId } })
    
    if (!restaurant) {
      return NextResponse.json({ error: "No active restaurant found in system." }, { status: 500 })
    }

    // 2. Find or create user
    let user = await prisma.user.findUnique({
      where: { phoneNumber: phone }
    })

    if (!user) {
      user = await prisma.user.create({
        data: { phoneNumber: phone, name: "New Customer" }
      })
    }

    // 3. Find or create membership
    let membership = await prisma.membership.findUnique({
      where: {
        userId_restaurantId: { userId: user.id, restaurantId: restaurant.id }
      }
    })

    const isNewMembership = !membership

    if (!membership) {
      membership = await prisma.membership.create({
        data: { userId: user.id, restaurantId: restaurant.id, pointsBalance: 0, lifetimePointsEarned: 0 }
      })
    }

    // ─── TIER SYSTEM ──────────────────────────────────────────────────────────
    // Determine current tier from lifetimePointsEarned and apply multiplier
    const tiers = getTierConfig(restaurant.tierConfig)
    const currentTier = getCurrentTier(membership.lifetimePointsEarned, tiers)
    const multiplier = currentTier.multiplier

    // 4. Calculate points based on restaurant rules, then apply tier multiplier
    const {base:basePoints,points:pointsAwarded}=earn(billAmount,restaurant,multiplier)
    if (basePoints <= 0) {
      return NextResponse.json({ error: "Bill amount too low to earn points." }, { status: 400 })
    }
    


    // 5. Check if this is the first EARN transaction (for welcome bonus via staff)
    const existingEarns = await prisma.transaction.count({
      where: { membershipId: membership.id, type: "EARN" }
    })
    const isFirstVisit = existingEarns === 0
    const newVisitCount = existingEarns + 1 // The visit count AFTER this transaction

    // 6. Build all DB operations
    const ops: any[] = [
      // Award points and update lifetime tracking
      prisma.membership.update({
        where: { id: membership.id },
        data: {
          pointsBalance: { increment: pointsAwarded },
          lifetimePointsEarned: { increment: pointsAwarded }
        }
      }),
      prisma.transaction.create({
        data: {
          membershipId: membership.id,
          billAmount: billAmount,
          pointsAwarded: pointsAwarded,
          type: "EARN",
          visitNumber: newVisitCount
        }
      })
    ]

    // 7. Welcome bonus (first visit via staff, new membership)
    let bonusAwarded = 0
    if (isFirstVisit && isNewMembership && restaurant.welcomeBonus > 0) {
      bonusAwarded = restaurant.welcomeBonus
      let expiresAt = null
      if (restaurant.bonusExpiryDays) {
        expiresAt = new Date()
        expiresAt.setDate(expiresAt.getDate() + restaurant.bonusExpiryDays)
      }
      ops.push(
        prisma.membership.update({
          where: { id: membership.id },
          data: { pointsBalance: { increment: bonusAwarded } }
        }),
        prisma.transaction.create({
          data: {
            membershipId: membership.id,
            billAmount: 0,
            pointsAwarded: bonusAwarded,
            type: "BONUS",
            expiresAt
          }
        })
      )
    }

    await prisma.$transaction(ops)

    // Inbox: visit stamped (always)
    await createMessage({
      membershipId: membership.id,
      restaurantId: restaurant.id,
      kind: "SYSTEM",
      title: `Visit #${newVisitCount} stamped — +${pointsAwarded} pts`,
      body: `Bill ₹${Number(billAmount).toFixed(0)} · ${multiplier}× ${currentTier.name} rate. Rate this visit for ${restaurant.normalFeedbackBonusPoints} points or leave enhanced feedback for ${restaurant.enhancedFeedbackBonusPoints}.`,
      ctaLabel: "View wallet",
      ctaHref: `/c/${restaurant.id}`,
    })

    // ─── MILESTONE SYSTEM ─────────────────────────────────────────────────────
    // Check after writing the EARN transaction whether this visit is a milestone
    let milestoneTrigger: { visitNumber: number; rewardName: string; redemptionCode: string } | null = null

    if (
      restaurant.milestoneEvery &&
      restaurant.milestoneEvery > 0 &&
      newVisitCount % restaurant.milestoneEvery === 0 &&
      restaurant.milestoneRewardId
    ) {
      const milestoneReward = await prisma.reward.findUnique({
        where: { id: restaurant.milestoneRewardId }
      })

      if (milestoneReward && milestoneReward.restaurantId===restaurant.id && milestoneReward.isActive) {
        // Generate a unique redemption code (ensure uniqueness)
        let code = newCode()
        let attempt = 0
        while (attempt < 10) {
          const existing = await prisma.redemption.findUnique({ where: { redemptionCode: code } })
          if (!existing) break
          code = newCode()
          attempt++
        }

        await prisma.$transaction([
          prisma.redemption.create({
            data: {
              membershipId: membership.id,
              rewardId: milestoneReward.id, cost:0, source:"MILESTONE",
              redemptionCode: code,
              status: "PENDING"
            }
          }),
          prisma.transaction.create({
            data: {
              membershipId: membership.id,
              billAmount: 0,
              pointsAwarded: 0,
              type: "MILESTONE",
              visitNumber: newVisitCount
            }
          })
        ])

        milestoneTrigger = {
          visitNumber: newVisitCount,
          rewardName: milestoneReward.name,
          redemptionCode: code
        }

        // Inbox: milestone unlocked
        await createMessage({
          membershipId: membership.id,
          restaurantId: restaurant.id,
          kind: "OFFER",
          title: `Milestone unlocked — free ${milestoneReward.name}`,
          body: `You hit visit #${newVisitCount}. A free “${milestoneReward.name}” is ready. Open your wallet to show the code.`,
          ctaLabel: "Show code",
          ctaHref: `/c/${restaurant.id}`,
        })
      }
    }

    const updatedMembership = await prisma.membership.findUnique({ where: { id: membership.id } })

    await automatic(restaurant.id,["welcome","thanks","goal"],membership.id)
    return NextResponse.json({ 
      success: true, 
      pointsAwarded, 
      bonusAwarded,
      newBalance: updatedMembership?.pointsBalance ?? 0,
      // Tier info
      tier: currentTier.name,
      tierMultiplier: multiplier,
      newLifetimePoints: updatedMembership?.lifetimePointsEarned ?? 0,
      // Milestone info (null if not triggered)
      milestoneTrigger
    }, { status: 200 })

  } catch (error: any) {
    console.error("Award Points Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
