import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import type { FeedbackDimensionKey, FeedbackRatings, FeedbackMicroIssues, FeedbackMode } from "@/lib/feedback-analytics"

type RatingsPayload = FeedbackRatings

type FeedbackPayload = {
  ratings: RatingsPayload
  overallRating: number
  favoriteDishIds?: string[]
  feedbackMode?: FeedbackMode
  issueDishIds?: string[]
  microIssues?: FeedbackMicroIssues
}

function safeParseFeedbackData(raw: unknown): FeedbackPayload | null {
  if (typeof raw !== "string") return null
  try {
    const parsed = JSON.parse(raw) as FeedbackPayload
    if (!parsed?.ratings || typeof parsed.overallRating !== "number") return null
    return parsed
  } catch {
    return null
  }
}

function toDishObjs(ids: string[] | null | undefined, byId: Record<string, { id: string; name: string; category?: string | null }>) {
  const out: Array<{ id: string; name: string; category?: string | null }> = []
  if (!Array.isArray(ids)) return out
  for (const id of ids) {
    if (!id) continue
    const meta = byId[id]
    if (meta) out.push(meta)
  }
  return out
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")
    const rangeDays = Number(searchParams.get("rangeDays") ?? "90")

    if (!rangeDays || rangeDays < 7) return NextResponse.json({ success: false, error: "Invalid rangeDays" }, { status: 400 })
    if (!pin) return NextResponse.json({ success: false, error: "Missing PIN" }, { status: 401 })

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (pin !== (restaurant as any).dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const now = new Date()
    const rangeFrom = new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000)

    const restaurantWithData = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        menuItems: true,
        memberships: {
          include: {
            user: true,
            transactions: {
              where: {
                type: "EARN",
                createdAt: { gte: rangeFrom, lte: now },
                hasFeedback: true,
                feedbackData: { not: null },
              },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    })

    if (!restaurantWithData) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })

    const menuItemsById: Record<string, { id: string; name: string; category?: string | null }> = {}
    for (const mi of restaurantWithData.menuItems) {
      menuItemsById[mi.id] = { id: mi.id, name: mi.name, category: (mi as any).category ?? null }
    }

    const customersByMembershipId = new Map<
      string,
      {
        membershipId: string
        customerName: string | null
        customerPhone: string | null
        submissions: any[]
      }
    >()

    for (const m of restaurantWithData.memberships) {
      const memberUser = (m as any).user
      const existing =
        customersByMembershipId.get(m.id) ??
        ({
          membershipId: m.id,
          customerName: memberUser?.name ?? null,
          customerPhone: memberUser?.phoneNumber ?? null,
          submissions: [],
        } as any)

      customersByMembershipId.set(m.id, existing)

      for (const tx of m.transactions as any[]) {
        const fb = safeParseFeedbackData(tx.feedbackData)
        if (!fb) continue

        const feedbackMode: FeedbackMode = fb.feedbackMode === "ENHANCED" ? "ENHANCED" : "NORMAL"
        const favoriteDishIds =
          Array.isArray(fb.favoriteDishIds) && fb.favoriteDishIds.length > 0
            ? fb.favoriteDishIds
            : typeof tx.favoriteDishIds === "string"
              ? tx.favoriteDishIds.split(",").map((s: string) => s.trim()).filter(Boolean)
              : []

        const issueDishIds = Array.isArray(fb.issueDishIds) ? fb.issueDishIds : []
        const microIssues = fb.microIssues ?? {}

        existing.submissions.push({
          transactionId: tx.id,
          createdAt: new Date(tx.createdAt).toISOString().slice(0, 10),
          billAmount: tx.billAmount ?? 0,
          pointsAwarded: tx.pointsAwarded ?? 0,
          feedbackMode,
          overallRating: fb.overallRating,
          ratings: fb.ratings,
          favoriteDishes: toDishObjs(favoriteDishIds, menuItemsById),
          issueDishes: toDishObjs(issueDishIds, menuItemsById),
          microIssues,
        })
      }
    }

    const customers = [...customersByMembershipId.values()].map((c) => ({
      ...c,
      submissions: c.submissions.sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))),
    }))

    // Sort customers by most recent submission.
    customers.sort((a: any, b: any) => {
      const ad = a.submissions?.[0]?.createdAt ?? ""
      const bd = b.submissions?.[0]?.createdAt ?? ""
      return String(bd).localeCompare(String(ad))
    })

    return NextResponse.json({ success: true, customers })
  } catch (e: any) {
    console.error("feedback/raw error", e)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

