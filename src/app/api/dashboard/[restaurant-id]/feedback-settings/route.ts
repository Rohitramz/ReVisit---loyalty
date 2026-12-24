import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

type Settings = {
  normalFeedbackBonusPoints: number
  enhancedFeedbackBonusPoints: number
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true, dashboardPin: true },
    })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    let settingsRow: { normalFeedbackBonusPoints: number; enhancedFeedbackBonusPoints: number } | null = null
    try {
      settingsRow = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: {
          normalFeedbackBonusPoints: true,
          enhancedFeedbackBonusPoints: true,
        },
      })
    } catch {
      // If the DB schema is behind (missing columns), keep dashboard usable with defaults.
      settingsRow = null
    }

    const settings: Settings = {
      normalFeedbackBonusPoints: settingsRow?.normalFeedbackBonusPoints ?? 10,
      enhancedFeedbackBonusPoints: settingsRow?.enhancedFeedbackBonusPoints ?? 15,
    }
    return NextResponse.json({ success: true, settings })
  } catch (e: any) {
    console.error("feedback-settings GET error:", e)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: { id: true, dashboardPin: true },
    })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    const body = await request.json()
    const normalFeedbackBonusPoints = Number(body?.normalFeedbackBonusPoints)
    const enhancedFeedbackBonusPoints = Number(body?.enhancedFeedbackBonusPoints)

    if (![normalFeedbackBonusPoints,enhancedFeedbackBonusPoints].every(n=>Number.isInteger(n)&&n>=0&&n<=1000000)) {
      return NextResponse.json({ success: false, error: "Enter whole points from 0 to 1,000,000." }, { status: 400 })
    }

    // Keep it sane.
    const safeNormal = Math.max(0, Math.round(normalFeedbackBonusPoints))
    const safeEnhanced = Math.max(0, Math.round(enhancedFeedbackBonusPoints))

    try {
      await prisma.restaurant.update({
        where: { id: restaurantId },
        data: {
          normalFeedbackBonusPoints: safeNormal,
          enhancedFeedbackBonusPoints: safeEnhanced,
        },
      })
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Unable to save feedback settings. Please run database migrations and redeploy.",
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      settings: { normalFeedbackBonusPoints: safeNormal, enhancedFeedbackBonusPoints: safeEnhanced },
    })
  } catch (e: any) {
    console.error("feedback-settings PATCH error:", e)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

