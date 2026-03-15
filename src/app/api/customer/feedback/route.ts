import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

// The 4 feedback criteria customers rate
const FEEDBACK_CRITERIA = ["food", "service", "ambience", "value"] as const
type Category = (typeof FEEDBACK_CRITERIA)[number]

export async function POST(request: Request) {
  try {
    const {
      userId,
      restaurantId,
      transactionId,
      ratings,        // { food: 1-5, service: 1-5, ambience: 1-5, value: 1-5 }
      favoriteDishIds // string[] — up to 3 dish IDs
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

    // Compute overall rating (average of all 4 sub-ratings)
    const categoryValues = FEEDBACK_CRITERIA.map((c: Category) => ratings[c] as number)
    const overallRating = Math.round(categoryValues.reduce((a, b) => a + b, 0) / categoryValues.length)

    // Build the JSON blob
    const feedbackPayload = {
      ratings,
      overallRating,
      favoriteDishIds: favoriteDishIds ?? [],
    }

    const dishIds = (favoriteDishIds as string[] ?? []).join(",")

    // Update the specific transaction if provided
    if (transactionId) {
      const tx = await prisma.transaction.findUnique({ where: { id: transactionId } })
      if (tx?.hasFeedback) {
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

    // Grant +10 points (increased from +5 to reflect richer feedback effort)
    const BONUS = 10
    await prisma.membership.update({
      where: { id: membership.id },
      data: { pointsBalance: { increment: BONUS } }
    })

    await prisma.transaction.create({
      data: {
        membershipId: membership.id,
        billAmount: 0,
        pointsAwarded: BONUS,
        type: "BONUS"
      }
    })

    return NextResponse.json({ success: true, pointsAwarded: BONUS, overallRating })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
