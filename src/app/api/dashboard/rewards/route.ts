import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function POST(request: NextRequest) {
  try {
    const { restaurantId, name, description, pointsCost } = await request.json()

    if (!restaurantId || !name || pointsCost === undefined) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      )
    }

    const reward = await prisma.reward.create({
      data: {
        restaurantId,
        name,
        description,
        pointsCost: Number(pointsCost),
        isActive: true
      }
    })

    return NextResponse.json({ success: true, reward })

  } catch (error: any) {
    console.error("Create Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
