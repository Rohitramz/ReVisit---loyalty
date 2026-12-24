import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

const DESC_MAX = 2000

export async function POST(request: NextRequest) {
  if(!await allow(request,"dashboard"))return denied()
  try {
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")
    const body = await request.json()
    const { restaurantId, name, description, pointsCost, isActive } = body

    if (!restaurantId) {
      return NextResponse.json({ success: false, error: "Missing restaurantId." }, { status: 400 })
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) {
      return NextResponse.json({ success: false, error: "Restaurant not found." }, { status: 404 })
    }
    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    const trimmed = typeof name === "string" ? name.trim() : ""
    if (!trimmed) {
      return NextResponse.json({ success: false, error: "Name is required." }, { status: 400 })
    }

    const cost = Number(pointsCost)
    if (!Number.isFinite(cost) || !Number.isInteger(cost) || cost <= 0) {
      return NextResponse.json({ success: false, error: "Points cost must be a positive integer." }, { status: 400 })
    }

    let desc: string | null = null
    if (description !== undefined && description !== null && String(description).trim() !== "") {
      const d = String(description).trim()
      if (d.length > DESC_MAX) {
        return NextResponse.json(
          { success: false, error: `Description must be at most ${DESC_MAX} characters.` },
          { status: 400 }
        )
      }
      desc = d
    }

    const active = isActive === undefined ? true : Boolean(isActive)

    const reward = await prisma.reward.create({
      data: {
        restaurantId,
        name: trimmed,
        description: desc,
        pointsCost: cost,
        isActive: active,
      },
    })

    return NextResponse.json({ success: true, reward })
  } catch (error: any) {
    console.error("Create Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
