import {allow,denied,newCode} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { createMessage } from "@/lib/inbox"
import { parseOfferRules } from "@/lib/offer-rules"
import { computeCodeExpiresAt, parseOfferRulesExtended } from "@/lib/voucher-offers"


export async function POST(req: Request) {
  if(!await allow(req,"customer"))return denied()
  try {
    const { userId, restaurantId, offerId, campaignId } = await req.json()

    if (!userId || !restaurantId || !offerId) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 })
    }

    const membership = await prisma.membership.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } },
      include: { restaurant: true },
    })

    if (!membership) {
      return NextResponse.json({ success: false, error: "Membership not found" }, { status: 404 })
    }

    const offer = await prisma.offer.findUnique({ where: { id: offerId } })
    if (!offer || offer.restaurantId !== restaurantId || !offer.isActive) {
      return NextResponse.json({ success: false, error: "Offer not available" }, { status: 404 })
    }

    const now = new Date()
    if (offer.startsAt && offer.startsAt > now) {
      return NextResponse.json({ success: false, error: "Offer not started yet" }, { status: 400 })
    }
    if (offer.endsAt && offer.endsAt < now) {
      return NextResponse.json({ success: false, error: "Offer expired" }, { status: 400 })
    }

    const existingPending = await prisma.offerRedemption.findFirst({
      where: { offerId, membershipId: membership.id, status: "PENDING" },
    })
    if (existingPending) {
      if (existingPending.expiresAt && existingPending.expiresAt < now) {
        await prisma.offerRedemption.update({
          where: { id: existingPending.id },
          data: { status: "EXPIRED" },
        })
      } else {
        return NextResponse.json({
          success: true,
          code: existingPending.code,
          alreadyClaimed: true,
          expiresAt: existingPending.expiresAt?.toISOString() ?? null,
        })
      }
    }

    const rules = parseOfferRules(offer.rulesJson)
    const rulesEx = parseOfferRulesExtended(offer.rulesJson)
    const maxPerMember = rules.maxUsesPerMember ?? 1
    const memberUses = await prisma.offerRedemption.count({
      where: {
        offerId,
        membershipId: membership.id,
        status: { in: ["PENDING", "COMPLETED"] },
      },
    })
    if (memberUses >= maxPerMember) {
      return NextResponse.json({ success: false, error: "You have already used this offer the maximum number of times." }, { status: 400 })
    }

    if (rules.maxUsesTotal != null) {
      const totalUses = await prisma.offerRedemption.count({
        where: {
          offerId,
          status: { in: ["PENDING", "COMPLETED"] },
        },
      })
      if (totalUses >= rules.maxUsesTotal) {
        return NextResponse.json({ success: false, error: "This offer is fully redeemed." }, { status: 400 })
      }
    }

    let code = newCode()
    let attempt = 0
    while (attempt < 10) {
      const found = await prisma.offerRedemption.findUnique({ where: { code } })
      if (!found) break
      code = newCode()
      attempt++
    }

    const duration=computeCodeExpiresAt(now,rulesEx)??new Date(now.getTime()+86400000)
    const expiresAt=offer.endsAt&&offer.endsAt<duration?offer.endsAt:duration
    const message=campaignId?await prisma.message.findFirst({where:{campaignId, membershipId:membership.id,campaign:{offerId}}}):null

    const redemption = await prisma.offerRedemption.create({
      data: {
        offerId,
        membershipId: membership.id,
        restaurantId,
        code,messageId:message?.id,
        status: "PENDING",
        expiresAt,
      },
      include: { offer: true },
    })

    await createMessage({
      membershipId: membership.id,
      restaurantId,
      kind: "OFFER",
      title: `Offer code ready — ${offer.name}`,
      body: `Show this code at checkout to use: “${offer.name}”. Staff will validate it during billing.`,
      ctaLabel: "Open wallet",
      ctaHref: `/c/${restaurantId}`,
    })

    return NextResponse.json({
      success: true,
      code: redemption.code,
      alreadyClaimed: false,
      expiresAt: redemption.expiresAt?.toISOString() ?? null,
    })
  } catch (error: any) {
    if(error.code==="P2002")return NextResponse.json({error:"Check your wallet for the existing code."},{status:409})
    console.error("Offer Claim Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
