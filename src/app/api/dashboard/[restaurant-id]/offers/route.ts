import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { computeCampaignWindow, type OfferRulesExtended } from "@/lib/voucher-offers"

function validateOfferCreate(body: {
  name?: string
  description?: string | null
  type?: string
  value?: number | null
  rules?: OfferRulesExtended
  isActive?: boolean
}) {
  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (!name) return { error: "Name is required." as const }
  if (!body.type) return { error: "Type is required." as const }

  let numValue: number | null = body.value === undefined || body.value === null ? null : Number(body.value)
  if (body.type === "PERCENT_OFF" || body.type === "FLAT_OFF") {
    if (numValue === null || !Number.isFinite(numValue) || numValue <= 0) {
      return { error: "Enter a positive value for this offer type." as const }
    }
  }
  if (body.type === "BONUS_POINTS") {
    if (numValue === null || !Number.isFinite(numValue) || numValue <= 0) {
      return { error: "Enter bonus points (positive number)." as const }
    }
    numValue = Math.floor(numValue)
  }
  if (body.type === "DOUBLE_POINTS") numValue = 2
  if (body.type === "FREE_ITEM") numValue = null

  const rules = (body.rules ?? {}) as OfferRulesExtended
  if (!rules.codeValidity?.kind) {
    rules.codeValidity = { kind: "DAYS", days: 7 }
  }
  if (!rules.campaign) {
    rules.campaign = { ends: "NEVER" }
  }

  return {
    name,
    description: body.description ?? null,
    type: body.type,
    value: numValue,
    rules,
    isActive: body.isActive !== false,
  }
}

export async function GET(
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
    if (!pin || pin !== restaurant.dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const offers = await prisma.offer.findMany({
      where: { restaurantId },
      orderBy: { createdAt: "desc" },
    })

    const ids = offers.map((o) => o.id)
    const counts =
      ids.length > 0
        ? await prisma.offerRedemption.groupBy({
            by: ["offerId"],
            where: { offerId: { in: ids }, status: { in: ["PENDING", "COMPLETED"] } },
            _count: { _all: true },
          })
        : []
    const countMap = Object.fromEntries(counts.map((c) => [c.offerId, c._count._all]))

    const enriched = offers.map((o) => ({
      ...o,
      claimedCount: countMap[o.id] ?? 0,
    }))

    return NextResponse.json({ success: true, offers: enriched })
  } catch (error: any) {
    console.error("Offers List Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(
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
    if (!pin || pin !== restaurant.dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const body = await request.json()

    if (body.duplicateFromId && typeof body.duplicateFromId === "string") {
      const src = await prisma.offer.findFirst({
        where: { id: body.duplicateFromId, restaurantId },
      })
      if (!src) return NextResponse.json({ success: false, error: "Source offer not found" }, { status: 404 })
      const dupName = typeof body.name === "string" && body.name.trim() ? body.name.trim() : `${src.name} (copy)`
      const now = new Date()
      const rules = JSON.parse(src.rulesJson || "{}") as OfferRulesExtended
      const window = computeCampaignWindow(now, rules)

      const offer = await prisma.offer.create({
        data: {
          restaurantId,
          name: dupName,
          description: src.description,
          type: src.type,
          value: src.value,
          rulesJson: src.rulesJson,
          isActive: true,
          startsAt: window.startsAt,
          endsAt: window.endsAt,
        },
      })
      return NextResponse.json({ success: true, offer })
    }

    const normalized = validateOfferCreate(body)
    if ("error" in normalized) {
      return NextResponse.json({ success: false, error: normalized.error }, { status: 400 })
    }

    const { name, description, type, value, rules, isActive } = normalized as {
      name: string
      description: string | null
      type: string
      value: number | null
      rules: OfferRulesExtended
      isActive: boolean
    }

    const now = new Date()
    const window = computeCampaignWindow(now, rules)

    const offer = await prisma.offer.create({
      data: {
        restaurantId,
        name,
        description,
        type,
        value,
        rulesJson: JSON.stringify(rules),
        isActive,
        startsAt: window.startsAt,
        endsAt: window.endsAt,
      },
    })

    return NextResponse.json({ success: true, offer })
  } catch (error: any) {
    console.error("Offer Create Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}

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
    if (!pin || pin !== restaurant.dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const { offerId, isActive } = await request.json()
    if (!offerId || isActive === undefined) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    const existing = await prisma.offer.findFirst({
      where: { id: offerId, restaurantId },
    })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Offer not found" }, { status: 404 })
    }

    const offer = await prisma.offer.update({
      where: { id: offerId },
      data: { isActive: Boolean(isActive) },
    })

    return NextResponse.json({ success: true, offer })
  } catch (error: any) {
    console.error("Offer Update Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
