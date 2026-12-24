import {allow,denied} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function GET(req: Request) {
  if(!await allow(req,"customer"))return denied()
  const { searchParams } = new URL(req.url)
  const userId = searchParams.get("userId")
  const restaurantId = searchParams.get("restaurantId")
  const kind = searchParams.get("kind") // optional filter

  if (!userId) {
    return NextResponse.json({ success: false, error: "User ID required" }, { status: 400 })
  }

  try {
    const memberships = await prisma.membership.findMany({
      where: {
        userId,
        ...(restaurantId ? { restaurantId } : {}),
      },
      select: {
        id: true,
        restaurantId: true,
        restaurant: { select: { id: true, name: true, coverImageUrl: true, category: true } },
      },
    })

    const membershipIds = memberships.map((m) => m.id)
    if (membershipIds.length === 0) {
      return NextResponse.json({
        success: true,
        unreadCount: 0,
        messages: [],
        memberships: [],
      })
    }

    const where: any = {
      membershipId: { in: membershipIds },
    }
    if (kind) where.kind = kind

    const [messages, unreadCount] = await Promise.all([
      prisma.message.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.message.count({
        where: {
          membershipId: { in: membershipIds },
          status: "UNREAD",
        },
      }),
    ])

    const membershipById = new Map(memberships.map((m) => [m.id, m]))
    const enriched = messages.map((msg) => ({
      ...msg,
      membership: membershipById.get(msg.membershipId) ?? null,
    }))

    return NextResponse.json({
      success: true,
      unreadCount,
      memberships,
      messages: enriched,
    })
  } catch (error: any) {
    console.error("Inbox Fetch Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

