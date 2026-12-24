import {allow,denied} from "@/lib/review"
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { createMessage } from '@/lib/inbox'

export async function POST(req: Request) {
  if(!await allow(req,"customer"))return denied()
  try {
    const { userId, restaurantId } = await req.json()

    if (!userId || !restaurantId) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 })
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId }
    })

    if (!restaurant) throw new Error("No restaurant found")

    // Check if membership already exists
    let membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } }
    })

    if (membership) {
       return NextResponse.json({ success: true, message: "Already joined" }, { status: 200 })
    }

    // Create Membership and grant Welcome Bonus if applicable
    const bonus = restaurant.welcomeBonus
    
    membership = await prisma.membership.create({
      data: { userId, restaurantId, pointsBalance: bonus }
    })

    if (bonus > 0) {
       let expiresAt = null
       if (restaurant.bonusExpiryDays) {
           expiresAt = new Date()
           expiresAt.setDate(expiresAt.getDate() + restaurant.bonusExpiryDays)
       }

       await prisma.transaction.create({
         data: {
           membershipId: membership.id,
           billAmount: 0,
           pointsAwarded: bonus,
           type: "BONUS",
           expiresAt: expiresAt
         }
       })
    }

    // Inbox welcome message
    await createMessage({
      membershipId: membership.id,
      restaurantId,
      kind: "SYSTEM",
      title: `Welcome to ${restaurant.name}`,
      body:
        bonus > 0
          ? `You’ve unlocked a welcome bonus of +${bonus} points. Your rewards are now live — start earning on your next visit.`
          : "Your loyalty wallet is ready. Start earning points on your next visit.",
      ctaLabel: "View wallet",
      ctaHref: `/c/${restaurantId}`,
    })

    return NextResponse.json({ success: true, membershipId: membership.id, bonusAwarded: bonus }, { status: 200 })

  } catch (error: any) {
    console.error("Join Loyalty Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
