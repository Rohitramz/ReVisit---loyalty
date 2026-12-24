import {allow,denied} from "@/lib/review"
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getTierConfig, getCurrentTier } from '@/lib/tiers'

export async function GET(req: Request) {
  if(!await allow(req,"customer"))return denied()
  const { searchParams } = new URL(req.url)
  const userId = searchParams.get('userId')

  if (!userId) {
    return NextResponse.json({ error: "User ID required" }, { status: 400 })
  }

  try {
    // Fetch user to get display name
    const user = await prisma.user.findUnique({ where: { id: userId } })

    const memberships = await prisma.membership.findMany({
      where: { userId },
      include: { restaurant: true }
    })

    // Attach tier info to each membership for home card badges
    const membershipsWithTier = memberships.map((m) => {
      const tiers = getTierConfig(m.restaurant.tierConfig)
      const currentTier = getCurrentTier(m.lifetimePointsEarned, tiers)
      return { ...m, currentTier }
    })

    const allRestaurants = await prisma.restaurant.findMany({where:{memberships:{some:{userId}}}})

    return NextResponse.json({ 
      success: true,
      userName: user?.name ?? null,
      memberships: membershipsWithTier,
      allRestaurants
    }, { status: 200 })

  } catch (error: any) {
    console.error("Home Fetch Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
