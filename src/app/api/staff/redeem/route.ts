import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: Request) {
  try {
    const { redemptionCode, restaurantId } = await req.json()

    if (!redemptionCode) {
      return NextResponse.json({ error: "Invalid code" }, { status: 400 })
    }

    // Find the redemption request
    const redemption = await prisma.redemption.findUnique({
      where: { redemptionCode },
      include: {
        reward: true,
        membership: true
      }
    })

    if (!redemption) {
      return NextResponse.json({ error: "Invalid redemption code." }, { status: 404 })
    }
    if (restaurantId && redemption.membership.restaurantId !== restaurantId) {
      return NextResponse.json({ error: "This code belongs to a different restaurant." }, { status: 400 })
    }

    if (redemption.status === "COMPLETED") {
      return NextResponse.json({ error: "Reward already claimed." }, { status: 400 })
    }

    if (redemption.status === "CANCELLED") {
      return NextResponse.json({ error: "Redemption was cancelled." }, { status: 400 })
    }

    // Verify user has enough points
    if (redemption.membership.pointsBalance < redemption.reward.pointsCost) {
      return NextResponse.json({ error: "Insufficient points for reward." }, { status: 400 })
    }

    // Perform transaction to deduct points and complete the redemption
    await prisma.$transaction([
      prisma.membership.update({
        where: { id: redemption.membershipId },
        data: { pointsBalance: { decrement: redemption.reward.pointsCost } }
      }),
      prisma.redemption.update({
        where: { id: redemption.id },
        data: { status: "COMPLETED", completedAt: new Date() }
      })
    ])

    return NextResponse.json({ 
      success: true, 
      rewardName: redemption.reward.name 
    }, { status: 200 })

  } catch (error: any) {
    console.error("Redeem Reward Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
