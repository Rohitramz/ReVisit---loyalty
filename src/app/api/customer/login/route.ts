import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export async function POST(req: Request) {
  try {
    const { phone } = await req.json()

    if (!phone) {
      return NextResponse.json({ error: "Phone number required" }, { status: 400 })
    }

    // MOCK OTP LOGIC: We just find or create the user directly
    const restaurant = await prisma.restaurant.findFirst()
    if (!restaurant) throw new Error("No restaurant found")

    let user = await prisma.user.findUnique({
      where: { phoneNumber: phone }
    })

    if (!user) {
      user = await prisma.user.create({
        data: { phoneNumber: phone, name: "New Customer" }
      })
    }

    let membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId: user.id, restaurantId: restaurant.id } }
    })

    if (!membership) {
      membership = await prisma.membership.create({
        data: { userId: user.id, restaurantId: restaurant.id, pointsBalance: 0 }
      })
    }

    return NextResponse.json({ 
      success: true, 
      user: {
        id: user.id,
        phone: user.phoneNumber,
        membershipId: membership.id
      }
    }, { status: 200 })

  } catch (error: any) {
    console.error("Login Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
