import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: Request) {
  try {
    const { userId, rewardId } = await req.json()

    if (!userId || !rewardId) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 })
    }

    const restaurant = await prisma.restaurant.findFirst()
    if (!restaurant) throw new Error("No restaurant found")

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId: restaurant.id } }
    })
    
    const reward = await prisma.reward.findUnique({ where: { id: rewardId } })

    if (!membership || !reward) {
      return NextResponse.json({ error: "Invalid membership or reward" }, { status: 404 })
    }

    if (membership.pointsBalance < reward.pointsCost) {
      return NextResponse.json({ error: "Not enough points" }, { status: 400 })
    }

    // Generate a simple 6-digit alphanumeric code
    const redemptionCode = Math.random().toString(36).substring(2, 8).toUpperCase()

    const redemption = await prisma.redemption.create({
      data: {
        membershipId: membership.id,
        rewardId: reward.id,
        redemptionCode: redemptionCode,
        status: "PENDING"
      }
    })

    return NextResponse.json({ 
      success: true, 
      redemptionCode,
    }, { status: 200 })

  } catch (error: any) {
    console.error("Redemption Creation Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
