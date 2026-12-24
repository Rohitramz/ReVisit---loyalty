import {allow,denied} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { createMessage } from "@/lib/inbox"

// The 4 feedback criteria customers rate
const FEEDBACK_CRITERIA = ["food", "service", "ambience", "value"] as const
type Category = (typeof FEEDBACK_CRITERIA)[number]

export async function POST(request: Request) {
  if(!await allow(request,"customer"))return denied()
  try {
    const {
      userId,
      restaurantId,
      transactionId,
      ratings,        // { food: 1-5, service: 1-5, ambience: 1-5, value: 1-5 }
      favoriteDishIds, // string[] — up to 3 dish IDs
      feedbackMode, // "NORMAL" | "ENHANCED"
      issueDishIds, // string[] — optional (ENHANCED only)
      microIssues, // { food?: string[]; service?: string[]; ambience?: string[]; value?: string[] } (ENHANCED only)
    } = await request.json()

    if (!userId || !restaurantId || !ratings) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    // Validate all 4 categories are present and in range
    for (const cat of FEEDBACK_CRITERIA) {
      const val = ratings[cat]
      if (!val || val < 1 || val > 5) {
        return NextResponse.json(
          { success: false, error: `Invalid rating for ${cat}` },
          { status: 400 }
        )
      }
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } }
    })

    if (!membership) {
      return NextResponse.json({ success: false, error: "Membership not found" }, { status: 404 })
    }

    const mode = feedbackMode === "ENHANCED" ? "ENHANCED" : "NORMAL"

    // Compute overall rating (average of all 4 sub-ratings)
    const categoryValues = FEEDBACK_CRITERIA.map((c: Category) => ratings[c] as number)
    const overallRating = Math.round(categoryValues.reduce((a, b) => a + b, 0) / categoryValues.length)

    // Build the JSON blob
    const feedbackPayload = {
      ratings,
      overallRating,
      favoriteDishIds: favoriteDishIds ?? [],
      feedbackMode: mode,
      issueDishIds: mode === "ENHANCED" ? (issueDishIds ?? []) : [],
      microIssues: mode === "ENHANCED" ? microIssues ?? {} : {},
    }

    const dishIds = (favoriteDishIds as string[] ?? []).join(",")

    // Update the specific transaction if provided
    if (transactionId) {
      const tx = await prisma.transaction.findUnique({ where: { id: transactionId } })
      if (!tx||tx.membershipId!==membership.id||tx.type!=="EARN"||tx.hasFeedback) {
        return NextResponse.json(
          { success: false, error: "Feedback already submitted for this visit" },
          { status: 400 }
        )
      }

      await prisma.transaction.update({
        where: { id: transactionId },
        data: {
          hasFeedback: true,
          feedbackData: JSON.stringify(feedbackPayload),
          favoriteDishIds: dishIds || null,
        }
      })
    }

    let restaurantBonusConfig: { normalFeedbackBonusPoints: number; enhancedFeedbackBonusPoints: number } | null = null
    try {
      restaurantBonusConfig = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: {
          normalFeedbackBonusPoints: true,
          enhancedFeedbackBonusPoints: true,
        },
      })
    } catch {
      restaurantBonusConfig = null
    }

    const normalBonus = restaurantBonusConfig?.normalFeedbackBonusPoints ?? 10
    const enhancedBonus = restaurantBonusConfig?.enhancedFeedbackBonusPoints ?? 15

    const BONUS = mode === "ENHANCED" ? enhancedBonus : normalBonus

    await prisma.membership.update({
      where: { id: membership.id },
      data: { pointsBalance: { increment: BONUS } }
    })

    await prisma.transaction.create({
      data: {
        membershipId: membership.id,
        billAmount: 0,
        pointsAwarded: BONUS,
        type: "BONUS",description:"Feedback bonus"
      }
    })

    // Inbox: feedback bonus confirmation
    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    await createMessage({
      membershipId: membership.id,
      restaurantId,
      kind: "SYSTEM",
      title: `Thanks for the ${mode === "ENHANCED" ? "enhanced" : "normal"} feedback${restaurant?.name ? ` — ${restaurant.name}` : ""}`,
      body: `You earned +${BONUS} bonus points for feedback. We’ll use this to improve your next experience.`,
      ctaLabel: "View wallet",
      ctaHref: `/c/${restaurantId}`,
    })

    return NextResponse.json({ success: true, pointsAwarded: BONUS, overallRating })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
