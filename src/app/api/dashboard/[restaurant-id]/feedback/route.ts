import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import {
  computeRawMetrics,
  scoreAndSegmentAll,
  type SegmentName,
} from "@/lib/segmentation"
import { computeFeedbackAnalytics, type FeedbackRatings, type FeedbackTx } from "@/lib/feedback-analytics"

function clampInt(n: number, min: number, max: number) {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}

type FeedbackPayload = {
  ratings: FeedbackRatings
  overallRating: number
  favoriteDishIds?: unknown
  feedbackMode?: "NORMAL" | "ENHANCED"
  issueDishIds?: unknown
  microIssues?: unknown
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

function toDishIds(favoriteDishIds: unknown, fallbackFavoriteDishIdsRaw: unknown): string[] {
  const fromFeedbackData = Array.isArray(favoriteDishIds) ? favoriteDishIds.map((x) => String(x)) : []
  if (fromFeedbackData.length > 0) return [...new Set(fromFeedbackData)].filter(Boolean)
  if (typeof fallbackFavoriteDishIdsRaw === "string") {
    const split = fallbackFavoriteDishIdsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    return [...new Set(split)]
  }
  return []
}

function toOptionalDishIds(dishIds: unknown): string[] {
  const out = Array.isArray(dishIds) ? dishIds.map((x) => String(x)).filter(Boolean) : []
  return [...new Set(out)]
}

function toMicroIssues(microIssuesRaw: unknown): Record<string, string[]> {
  if (!microIssuesRaw || typeof microIssuesRaw !== "object") return {}
  const out: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(microIssuesRaw as any)) {
    if (Array.isArray(v)) {
      out[k] = v.map((x) => String(x)).filter(Boolean)
    }
  }
  return out
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ "restaurant-id": string }> }) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const rangeDays = clampInt(Number(searchParams.get("rangeDays") ?? "90"), 7, 180)
    const minMentions = clampInt(Number(searchParams.get("minMentions") ?? "3"), 1, 25)
    const segment = searchParams.get("segment") ?? "All"

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        menuItems: true,
        memberships: {
          include: {
            user: true,
            transactions: {
              where: { type: "EARN" },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
    })

    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const menuItemsById: Record<string, { id: string; name: string; category?: string | null }> = {}
    for (const mi of restaurant.menuItems) {
      menuItemsById[mi.id] = { id: mi.id, name: mi.name, category: (mi as any).category ?? null }
    }

    // Build (optional) segment filter mapping using the same scoring approach as the main dashboard.
    const now = new Date()
    let eligibleMembershipIds: Set<string> | null = null
    if (segment && segment !== "All") {
      const raw = restaurant.memberships.map((m) => {
        const earnTxs = m.transactions.map((t) => ({ billAmount: t.billAmount, createdAt: t.createdAt }))
        return computeRawMetrics(m.id, now, earnTxs)
      })
      const scored = scoreAndSegmentAll(raw)
      const scoreMap = new Map(scored.map((s) => [s.id, s]))

      eligibleMembershipIds = new Set<string>()
      for (const m of restaurant.memberships) {
        const sc = scoreMap.get(m.id)
        if (!sc) continue
        if (sc.segment === segment) eligibleMembershipIds.add(m.id)
      }
    }

    const rangeFrom = new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000)

    let paidVisitsCount = 0
    const events: FeedbackTx[] = []

    for (const m of restaurant.memberships) {
      if (eligibleMembershipIds && !eligibleMembershipIds.has(m.id)) continue

      for (const tx of m.transactions as any[]) {
        if (!(tx.createdAt instanceof Date)) continue
        if (tx.createdAt < rangeFrom || tx.createdAt > now) continue

        paidVisitsCount++

        if (!tx.hasFeedback || !tx.feedbackData) continue
        const fb = safeParseFeedbackData(tx.feedbackData)
        if (!fb) continue

        const dishIds = toDishIds(fb.favoriteDishIds, tx.favoriteDishIds)
        const issueDishIds = toOptionalDishIds((fb as any).issueDishIds)
        const feedbackMode: "NORMAL" | "ENHANCED" = fb.feedbackMode === "ENHANCED" ? "ENHANCED" : "NORMAL"
        const microIssues = toMicroIssues((fb as any).microIssues)

        events.push({
          membershipId: m.id,
          transactionId: tx.id,
          createdAt: tx.createdAt,
          billAmount: Number(tx.billAmount ?? 0),
          overallRating: Number(fb.overallRating), itemScores:Object.fromEntries(((fb as any).items||[]).map((i:any)=>[i.id,i.score])),
          ratings: {
            food: Number((fb.ratings as any).food ?? 0),
            service: Number((fb.ratings as any).service ?? 0),
            ambience: Number((fb.ratings as any).ambience ?? 0),
            value: Number((fb.ratings as any).value ?? 0),
          },
          favoriteDishIds: dishIds,
          feedbackMode,
          issueDishIds,
          microIssues,
        })
      }
    }

    // Engine treats events as feedback submissions; dish metrics come only from events with dish IDs.
    const analytics = computeFeedbackAnalytics({
      now,
      rangeDays,
      minMentions,
      events,
      paidVisitsCount,
      menuItemsById,
    })

    return NextResponse.json({ success: true, analytics })
  } catch (error: any) {
    console.error("Feedback analytics API Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

