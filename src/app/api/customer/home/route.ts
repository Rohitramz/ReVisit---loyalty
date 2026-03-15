import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const userId = searchParams.get('userId')

  if (!userId) {
    return NextResponse.json({ error: "User ID required" }, { status: 400 })
  }

  try {
    const memberships = await prisma.membership.findMany({
      where: { userId },
      include: {
        restaurant: true
      }
    })

    const allRestaurants = await prisma.restaurant.findMany()

    return NextResponse.json({ 
      success: true, 
      memberships,
      allRestaurants
    }, { status: 200 })

  } catch (error: any) {
    console.error("Home Fetch Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
