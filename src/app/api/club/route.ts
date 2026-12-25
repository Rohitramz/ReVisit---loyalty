import { cardData } from "@/lib/cardData";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { workspace, denied } from "@/lib/review";
import { getTierConfig, getCurrentTier } from "@/lib/tiers";
import { numberFor, Rule, Receipt, ItemRating } from "@/lib/club";
import { parseOfferRules } from "@/lib/offer-rules";
export async function GET(req: Request) {
  const c = await workspace();
  if (!c)
    return NextResponse.json(
      { error: "Open the demo from home." },
      { status: 403 },
    );
  const uid = new URL(req.url).searchParams.get("user") || "-";
  const { cards } = await cardData(uid, c);
  if (!cards.length) return denied();
  return NextResponse.json(
    { cards, current: c.id },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const c = await workspace();
  if (!c || req.headers.get("x-owner-pin") !== c.dashboardPin)
    return NextResponse.json(
      { error: "Open the demo from home." },
      { status: 403 },
    );
  const r: Rule = await req.json();
  if (
    typeof r.name !== "string" ||
    !r.name.trim() ||
    r.name.length > 40 ||
    typeof r.enabled !== "boolean" ||
    typeof r.perVisit !== "boolean" ||
    typeof r.rewardId !== "string" ||
    !Number.isInteger(r.target) ||
    r.target < 2 ||
    r.target > 20 ||
    !Array.isArray(r.items) ||
    !r.items.length ||
    !r.items.every((x) => typeof x === "string") ||
    (await prisma.menuItem.count({
      where: { id: { in: r.items }, restaurantId: c.id },
    })) !== r.items.length ||
    !(await prisma.reward.findFirst({
      where: { id: r.rewardId, restaurantId: c.id, isActive: true },
    }))
  )
    return Response.json(
      { error: "Choose products, an active reward and a target from 2 to 20." },
      { status: 400 },
    );
  await prisma.restaurant.update({
    where: { id: c.id },
    data: { stampRule: JSON.stringify(r) },
  });
  return Response.json({ success: true });
}
