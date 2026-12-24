import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { validateTierConfigJson } from "@/lib/program-config"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ "restaurant-id": string }> }
) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) {
      return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
    }

    const body = await request.json()

    const updateData: Record<string, unknown> = {}
    if (body.pointsPerCurrencyUnit !== undefined) {
      const n = Number(body.pointsPerCurrencyUnit)
      if (!Number.isFinite(n) || n <= 0) {
        return NextResponse.json({ success: false, error: "pointsPerCurrencyUnit must be a positive number." }, { status: 400 })
      }
      updateData.pointsPerCurrencyUnit = n
    }
    if (body.currencyUnit !== undefined) {
      const n = Number(body.currencyUnit)
      if (!Number.isFinite(n) || n <= 0) {
        return NextResponse.json({ success: false, error: "currencyUnit must be a positive number." }, { status: 400 })
      }
      updateData.currencyUnit = n
    }
    if (body.welcomeBonus !== undefined) {
      const n = Number(body.welcomeBonus)
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ success: false, error: "welcomeBonus must be ≥ 0." }, { status: 400 })
      }
      updateData.welcomeBonus = n
    }
    if (body.bonusExpiryDays !== undefined) {
      updateData.bonusExpiryDays = body.bonusExpiryDays === null ? null : Number(body.bonusExpiryDays)
      if (updateData.bonusExpiryDays !== null && (!Number.isFinite(updateData.bonusExpiryDays as number) || (updateData.bonusExpiryDays as number) < 0)) {
        return NextResponse.json({ success: false, error: "bonusExpiryDays must be null or a non-negative number." }, { status: 400 })
      }
    }
    if (body.tierConfig !== undefined) {
      const raw = body.tierConfig === null || body.tierConfig === "" ? null : String(body.tierConfig)
      if (raw === null) {
        updateData.tierConfig = null
      } else {
        const v = validateTierConfigJson(raw)
        if (!v.ok) return NextResponse.json({ success: false, error: v.error }, { status: 400 })
        const normalized = v.tiers.map(({ name, minPoints, multiplier }) => ({ name, minPoints, multiplier }))
        updateData.tierConfig = JSON.stringify(normalized)
      }
    }
    if (body.milestoneEvery !== undefined) {
      updateData.milestoneEvery = body.milestoneEvery === null ? null : Number(body.milestoneEvery)
      if (updateData.milestoneEvery !== null && (!Number.isFinite(updateData.milestoneEvery as number) || (updateData.milestoneEvery as number) < 1)) {
        return NextResponse.json({ success: false, error: "milestoneEvery must be null or an integer ≥ 1." }, { status: 400 })
      }
    }
    if (body.milestoneRewardId !== undefined) updateData.milestoneRewardId = body.milestoneRewardId || null

    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: updateData as any,
    })

    return NextResponse.json({ success: true, restaurant: updated })
  } catch (error: any) {
    console.error("Program Update Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

