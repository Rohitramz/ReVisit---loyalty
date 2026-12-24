import {allow,denied} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"

export async function GET(request: Request) {
  if(!await allow(request,"customer"))return denied()
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId")
  const restaurantId = searchParams.get("restaurantId")

  if (!userId || !restaurantId) {
    return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
  }

  try {
    const membership = await prisma.membership.findUnique({
      where: {
        userId_restaurantId: { userId, restaurantId }
      },
      include: {
        transactions: {
          where: { type: "EARN" },
          orderBy: { createdAt: "desc" }
        }
      }
    })

    if (!membership) {
      return NextResponse.json({ success: false, error: "Membership not found" }, { status: 404 })
    }

    // Parse feedbackData JSON string into an object for each transaction.
    // (Cast to any handles stale IDE types; runtime Prisma client is up-to-date after migration.)
    const history = membership.transactions.map((tx: any) => ({
      ...tx,
      feedbackData: tx.feedbackData ? JSON.parse(tx.feedbackData) : null,
    }))

    return NextResponse.json({ success: true, history })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
