import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import type { Restaurant, Reward } from "@prisma/client"
import prisma from "@/lib/prisma"

const DESC_MAX = 2000

const MILESTONE_ERROR =
  "This reward is used by your milestone program. Change the milestone reward in Program Builder first."

async function assertRewardAccess(
  rewardId: string,
  restaurantId: string,
  pin: string | null
): Promise<NextResponse | { reward: Reward; restaurant: Restaurant }> {
  if (!pin) {
    return NextResponse.json({ success: false, error: "Missing PIN." }, { status: 401 })
  }
  const reward = await prisma.reward.findUnique({ where: { id: rewardId } })
  if (!reward) {
    return NextResponse.json({ success: false, error: "Reward not found." }, { status: 404 })
  }
  if (reward.restaurantId !== restaurantId) {
    return NextResponse.json({ success: false, error: "Reward not found." }, { status: 404 })
  }
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
  if (!restaurant) {
    return NextResponse.json({ success: false, error: "Restaurant not found." }, { status: 404 })
  }
  if (pin !== restaurant.dashboardPin) {
    return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })
  }
  return { reward, restaurant }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if(!await allow(request,"dashboard"))return denied()
  try {
    const rewardId = (await params).id
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")
    const data = await request.json()
    const restaurantId = data.restaurantId as string | undefined

    if (!restaurantId) {
      return NextResponse.json({ success: false, error: "Missing restaurantId." }, { status: 400 })
    }

    const access = await assertRewardAccess(rewardId, restaurantId, pin)
    if (access instanceof NextResponse) return access
    const { reward, restaurant } = access

    if (data.isActive === false && restaurant.milestoneRewardId === reward.id) {
      return NextResponse.json({ success: false, error: MILESTONE_ERROR }, { status: 400 })
    }

    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) {
      const trimmed = typeof data.name === "string" ? data.name.trim() : ""
      if (!trimmed) {
        return NextResponse.json({ success: false, error: "Name cannot be empty." }, { status: 400 })
      }
      updateData.name = trimmed
    }
    if (data.description !== undefined) {
      if (data.description === null || String(data.description).trim() === "") {
        updateData.description = null
      } else {
        const d = String(data.description).trim()
        if (d.length > DESC_MAX) {
          return NextResponse.json(
            { success: false, error: `Description must be at most ${DESC_MAX} characters.` },
            { status: 400 }
          )
        }
        updateData.description = d
      }
    }
    if (data.pointsCost !== undefined) {
      const cost = Number(data.pointsCost)
      if (!Number.isFinite(cost) || !Number.isInteger(cost) || cost <= 0) {
        return NextResponse.json({ success: false, error: "Points cost must be a positive integer." }, { status: 400 })
      }
      updateData.pointsCost = cost
    }
    if (data.isActive !== undefined) {
      updateData.isActive = Boolean(data.isActive)
    }

    const updated = await prisma.reward.update({
      where: { id: rewardId },
      data: updateData as any,
    })

    return NextResponse.json({ success: true, reward: updated })
  } catch (error: any) {
    console.error("Update Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if(!await allow(request,"dashboard"))return denied()
  try {
    const rewardId = (await params).id
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")
    const restaurantId = searchParams.get("restaurantId")

    if (!restaurantId) {
      return NextResponse.json({ success: false, error: "Missing restaurantId." }, { status: 400 })
    }

    const access = await assertRewardAccess(rewardId, restaurantId, pin)
    if (access instanceof NextResponse) return access
    const { reward, restaurant } = access

    if (restaurant.milestoneRewardId === reward.id) {
      return NextResponse.json({ success: false, error: MILESTONE_ERROR }, { status: 400 })
    }

    const updated = await prisma.reward.update({
      where: { id: rewardId },
      data: { isActive: false },
    })

    return NextResponse.json({ success: true, reward: updated })
  } catch (error: any) {
    console.error("Delete Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
