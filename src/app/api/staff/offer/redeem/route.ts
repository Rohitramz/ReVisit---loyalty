import {allow,denied} from "@/lib/review"
import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { parseOfferRules, describeOfferType } from "@/lib/offer-rules"
import { parseOfferRulesExtended } from "@/lib/voucher-offers"

function staffHintForOffer(
  type: string,
  value: number | null,
  bill: number | undefined,
  rulesJson: string | null | undefined
): string {
  const b = bill != null && Number.isFinite(bill) ? bill : null
  switch (type) {
    case "PERCENT_OFF": {
      const rules = parseOfferRulesExtended(rulesJson)
      const cap = rules.maxDiscountCap
      if (value != null && b != null) {
        let est = Math.round((b * value) / 100)
        if (cap != null && cap > 0 && est > cap) est = Math.round(cap)
        const capHint = cap != null && cap > 0 ? ` (max ₹${cap})` : ""
        return `Apply ~₹${est} discount (${value}% off)${capHint} on this bill.`
      }
      return value != null ? `Apply ${value}% off the bill before payment.` : "Apply the percent discount to the bill."
    }
    case "FLAT_OFF":
      return value != null ? `Subtract ₹${value} from the bill (after any minimums).` : "Apply the flat discount."
    case "FREE_ITEM":
      return "Comp or remove the complimentary item from the check."
    case "BONUS_POINTS":
      return "Bonus points are credited to the customer’s wallet automatically."
    case "DOUBLE_POINTS":
      return "On their next visit, award points at 2× the normal earn rate (enter bill as usual on the Award tab)."
    default:
      return describeOfferType(type, value)
  }
}

export async function POST(req: Request) {
  if(!await allow(req,"staff"))return denied()
  try {
    const { code, billAmount, restaurantId } = await req.json()

    if (!code) {
      return NextResponse.json({ success: false, error: "Invalid code" }, { status: 400 })
    }

    const redemption = await prisma.offerRedemption.findUnique({
      where: { code: String(code).toUpperCase() },
      include: { offer: true, membership: { include: { user: true } } },
    })

    if (!redemption) {
      return NextResponse.json({ success: false, error: "Invalid offer code." }, { status: 404 })
    }
    if (restaurantId && redemption.restaurantId !== restaurantId) {
      return NextResponse.json({ success: false, error: "This code belongs to a different restaurant." }, { status: 400 })
    }

    if (redemption.status === "COMPLETED") {
      return NextResponse.json({ success: false, error: "Offer already used." }, { status: 400 })
    }

    if (redemption.status === "CANCELLED" || redemption.status === "EXPIRED") {
      return NextResponse.json({ success: false, error: "Offer is not valid." }, { status: 400 })
    }

    const now = new Date()
    if (redemption.status === "PENDING" && redemption.expiresAt && redemption.expiresAt < now) {
      await prisma.offerRedemption.update({
        where: { id: redemption.id },
        data: { status: "EXPIRED" },
      })
      return NextResponse.json({ success: false, error: "This code has expired." }, { status: 400 })
    }

    const offer = redemption.offer
    if(!offer.isActive||offer.startsAt&&offer.startsAt>now||offer.endsAt&&offer.endsAt<=now||billAmount!=null&&(!Number.isFinite(billAmount)||billAmount<0))return NextResponse.json({error:"Offer unavailable or invalid amount"},{status:400})
    const rules = parseOfferRules(offer.rulesJson)
    const minBill = rules.minBill !== undefined && rules.minBill !== null ? Number(rules.minBill) : null

    if (minBill !== null) {
      const bill = Number(billAmount ?? 0)
      if (!bill || bill < minBill) {
        return NextResponse.json(
          { success: false, error: `Minimum bill is ₹${minBill}.` },
          { status: 400 }
        )
      }
    }

    const billNum = billAmount === undefined || billAmount === null ? undefined : Number(billAmount)
    let bonusPoints = 0
    if (offer.type === "BONUS_POINTS" && offer.value != null) {
      bonusPoints = Math.floor(Number(offer.value))
      if (!Number.isFinite(bonusPoints) || bonusPoints < 0) bonusPoints = 0
    }

    const cap=parseOfferRulesExtended(offer.rulesJson).maxDiscountCap
    const discount=offer.type==="PERCENT_OFF"||offer.type==="FLAT_OFF"?billNum==null?null:Math.min(billNum,Math.max(0,offer.type==="PERCENT_OFF"?Math.min(Math.round(billNum*(offer.value??0)/100),cap&&cap>0?cap:Infinity):(offer.value??0))):offer.type==="FREE_ITEM"?null:0
    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.offerRedemption.update({
        where: { id: redemption.id,status:"PENDING" },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          billAmount: billNum === undefined ? null : billNum,discount,
        },
      })

      if (bonusPoints > 0) {
        await tx.membership.update({
          where: { id: redemption.membershipId },
          data: { pointsBalance: { increment: bonusPoints } },
        })
        await tx.transaction.create({
          data: {
            membershipId: redemption.membershipId,
            billAmount: 0,
            pointsAwarded: bonusPoints,
            type: "BONUS",description:offer.name,reference:"offer:"+redemption.id,
          },
        })
      }

      return r
    })

    const hint = staffHintForOffer(offer.type, offer.value, billNum, offer.rulesJson)

    return NextResponse.json({
      success: true,
      offerName: offer.name,
      offerType: offer.type,
      offerValue: offer.value,
      customerPhone: redemption.membership.user?.phoneNumber ?? "",
      staffHint: hint,
      bonusPointsGranted: bonusPoints > 0 ? bonusPoints : undefined,
      redemption: updated,
    })
  } catch (error: any) {
    if(error.code==="P2025")return NextResponse.json({error:"This offer is no longer available."},{status:409})
    console.error("Offer Redeem Error:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}

