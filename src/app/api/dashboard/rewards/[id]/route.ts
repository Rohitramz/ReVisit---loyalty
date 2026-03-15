import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rewardId = (await params).id
    const data = await request.json()

    // Filter out undefined/null fields effectively if they exist, except boolean
    const updateData: any = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.description !== undefined) updateData.description = data.description
    if (data.pointsCost !== undefined) updateData.pointsCost = Number(data.pointsCost)
    if (data.isActive !== undefined) updateData.isActive = data.isActive

    const reward = await prisma.reward.update({
      where: { id: rewardId },
      data: updateData
    })

    // If there is milestone logic attached, we handle it elsewhere or here if `isMilestone` boolean is passed
    // We kept it simple: milestone is defined on Restaurant model, not here.

    return NextResponse.json({ success: true, reward })

  } catch (error: any) {
    console.error("Update Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rewardId = (await params).id

    // Soft delete to preserve redemption history
    const reward = await prisma.reward.update({
      where: { id: rewardId },
      data: { isActive: false }
    })

    return NextResponse.json({ success: true, reward })

  } catch (error: any) {
    console.error("Delete Reward Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
