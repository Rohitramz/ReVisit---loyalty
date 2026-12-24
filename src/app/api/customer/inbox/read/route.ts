import {allow,denied} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function POST(req: Request) {
  if(!await allow(req,"customer"))return denied()
  try {
    const { userId, messageId, restaurantId } = await req.json()

    if (!userId || !messageId) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    const message = await prisma.message.findUnique({ where: { id: messageId } })
    if (!message) {
      return NextResponse.json({ success: false, error: "Message not found" }, { status: 404 })
    }

    const membership = await prisma.membership.findUnique({ where: { id: message.membershipId } })
    if (!membership || membership.userId !== userId) {
      return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 })
    }

    // Optional safety check if UI provided restaurantId
    if (restaurantId && membership.restaurantId !== restaurantId) {
      return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 })
    }

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { status: "READ", readAt: new Date() },
    })

    return NextResponse.json({ success: true, message: updated })
  } catch (error: any) {
    console.error("Inbox Read Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

