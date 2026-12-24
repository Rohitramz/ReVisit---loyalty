import {allow,denied} from "@/lib/review"
import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { computeCampaignWindow, type OfferRulesExtended } from "@/lib/voucher-offers"

function validateAndNormalizeOfferBody(body: {
  name?: string
  description?: string | null
  type?: string
  value?: number | null
  rules?: OfferRulesExtended
  isActive?: boolean
}):
  | { error: string }
  | {
      name: string
      type: string
      value: number | null
      description: string | null
      rules: OfferRulesExtended
      isActive?: boolean
    } {
  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (!name) return { error: "Name is required." }
  if (!body.type) return { error: "Type is required." }

  let numValue: number | null = body.value === undefined || body.value === null ? null : Number(body.value)
  if (body.type === "PERCENT_OFF" || body.type === "FLAT_OFF") {
    if (numValue === null || !Number.isFinite(numValue) || numValue <= 0) {
      return { error: "Enter a positive value for this offer type." }
    }
  }
  if (body.type === "BONUS_POINTS") {
    if (numValue === null || !Number.isFinite(numValue) || numValue <= 0) {
      return { error: "Enter bonus points (positive number)." }
    }
    numValue = Math.floor(numValue)
  }
  if (body.type === "DOUBLE_POINTS") numValue = 2
  if (body.type === "FREE_ITEM") numValue = null

  const rules = { ...(body.rules ?? {}) } as OfferRulesExtended
  if (!rules.codeValidity?.kind) rules.codeValidity = { kind: "DAYS", days: 7 }
  if (!rules.campaign) rules.campaign = { ends: "NEVER" }

  return { name, type: body.type, value: numValue, description: body.description ?? null, rules, isActive: body.isActive }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ "restaurant-id": string; "offer-id": string }> }
) {
  if(!await allow(request,"dashboard",(await params)["restaurant-id"]))return denied()
  try {
    const restaurantId = (await params)["restaurant-id"]
    const offerId = (await params)["offer-id"]
    const { searchParams } = new URL(request.url)
    const pin = searchParams.get("pin")

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } })
    if (!restaurant) return NextResponse.json({ success: false, error: "Restaurant not found" }, { status: 404 })
    if (!pin || pin !== restaurant.dashboardPin) return NextResponse.json({ success: false, error: "Incorrect PIN." }, { status: 401 })

    const existing = await prisma.offer.findFirst({ where: { id: offerId, restaurantId } })
    if (!existing) return NextResponse.json({ success: false, error: "Offer not found" }, { status: 404 })

    const body = await request.json()
    const normalized = validateAndNormalizeOfferBody(body)
    if ("error" in normalized) {
      return NextResponse.json({ success: false, error: normalized.error }, { status: 400 })
    }

    const { name, type, value, description, rules, isActive } = normalized
    const now = new Date()
    const window = computeCampaignWindow(now, rules)

    const offer = await prisma.offer.update({
      where: { id: offerId },
      data: {
        name,
        description,
        type,
        value,
        rulesJson: JSON.stringify(rules),
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      },
    })

    return NextResponse.json({ success: true, offer })
  } catch (error: any) {
    console.error("Offer Update Error:", error)
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 })
  }
}
