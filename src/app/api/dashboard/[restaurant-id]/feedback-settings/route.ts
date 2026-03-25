import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

type Settings = {
  normalFeedbackBonusPoints: number
  enhancedFeedbackBonusPoints: number
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== (restaurant as any).dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const rows = (await prisma.$queryRaw<Settings[]>`
      SELECT 
        normalFeedbackBonusPoints as normalFeedbackBonusPoints,
        enhancedFeedbackBonusPoints as enhancedFeedbackBonusPoints
      FROM Restaurant
      WHERE id = ${restaurantId}
    `) as unknown as Settings[]

    const settings = rows?.[0] ?? { normalFeedbackBonusPoints: 10, enhancedFeedbackBonusPoints: 15 }
    return NextResponse.json({ success: true, settings })
  } catch (e: any) {
    console.error("feedback-settings GET error:", e)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== (restaurant as any).dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const body = await request.json()
    const normalFeedbackBonusPoints = Number(body?.normalFeedbackBonusPoints)
    const enhancedFeedbackBonusPoints = Number(body?.enhancedFeedbackBonusPoints)

    if (!Number.isFinite(normalFeedbackBonusPoints) || !Number.isFinite(enhancedFeedbackBonusPoints)) {
      return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 })
    }

    // Keep it sane.
    const safeNormal = Math.max(0, Math.round(normalFeedbackBonusPoints))
    const safeEnhanced = Math.max(0, Math.round(enhancedFeedbackBonusPoints))

    await prisma.$executeRaw`
      UPDATE Restaurant
      SET
        normalFeedbackBonusPoints = ${safeNormal},
        enhancedFeedbackBonusPoints = ${safeEnhanced}
      WHERE id = ${restaurantId}
    `

    return NextResponse.json({
      success: true,
      settings: { normalFeedbackBonusPoints: safeNormal, enhancedFeedbackBonusPoints: safeEnhanced },
    })
  } catch (e: any) {
    console.error("feedback-settings PATCH error:", e)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

