import {allow,denied,newCode} from "@/lib/review"
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { createMessage } from '@/lib/inbox'

export async function POST(req: Request) {
  if(!await allow(req,"customer"))return denied()
  try {
    const { userId, rewardId, restaurantId } = await req.json()

    if (!userId || !rewardId) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 })
    }

    const reward = await prisma.reward.findUnique({ where: { id: rewardId } })
    if (!reward || !reward.isActive || reward.restaurantId!==restaurantId) {
      return NextResponse.json({ error: "Reward not found" }, { status: 404 })
    }

    const resolvedRestaurantId = restaurantId ?? reward.restaurantId
    const restaurant = await prisma.restaurant.findUnique({ where: { id: resolvedRestaurantId } })
    if (!restaurant) throw new Error("No restaurant found")

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId: restaurant.id } }
    })

    if (!membership || !reward) {
      return NextResponse.json({ error: "Invalid membership or reward" }, { status: 404 })
    }

    if (membership.pointsBalance < reward.pointsCost) {
      return NextResponse.json({ error: "Not enough points" }, { status: 400 })
    }

    const where={membershipId:membership.id,rewardId:reward.id,source:"POINTS",status:"PENDING"}
    await prisma.redemption.updateMany({where:{...where,expiresAt:{lte:new Date()}},data:{status:"EXPIRED"}})
    const pending=await prisma.redemption.findFirst({where})
    if(pending)return NextResponse.json({success:true,redemptionCode:pending.redemptionCode})
    const redemptionCode = newCode()

    const redemption = await prisma.redemption.create({
      data: {
        membershipId: membership.id,
        rewardId: reward.id,
        redemptionCode: redemptionCode, cost:reward.pointsCost,expiresAt:new Date(Date.now()+600000),
        status: "PENDING"
      }
    })

    // Inbox: reward code generated
    await createMessage({
      membershipId: membership.id,
      restaurantId: restaurant.id,
      kind: "OFFER",
      title: `Reward code ready — ${reward.name}`,
      body: `Show this code at checkout to redeem “${reward.name}”. Your points will be deducted when staff validates it.`,
      ctaLabel: "Open wallet",
      ctaHref: `/c/${restaurant.id}`,
    })

    return NextResponse.json({ 
      success: true, 
      redemptionCode,
    }, { status: 200 })

  } catch (error: any) {
    if(error.code==="P2002")return NextResponse.json({error:"Check your wallet for the existing code."},{status:409})
    console.error("Redemption Creation Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
