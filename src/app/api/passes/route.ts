import prisma from "@/lib/prisma";
import { workspace, denied } from "@/lib/review";
import { parseOfferRules } from "@/lib/offer-rules";
export async function GET(req: Request) {
  const c = await workspace();
  if (!c) return denied();
  const params = new URL(req.url).searchParams;
  const m = await prisma.membership.findFirst({
    where: {
      restaurantId: c.id,
      ...(params.get("member")
        ? { id: params.get("member")! }
        : { userId: params.get("user") || "-" }),
    },
    include: {
      transactions: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      redemptions: { where: { status: "PENDING" }, include: { reward: true } },
      offerRedemptions: {
        where: { status: "PENDING" },
        include: { offer: true },
      },
    },
  });
  if (!m) return denied();
  let balance =
    m.pointsBalance - m.transactions.reduce((v, t) => v + t.pointsAwarded, 0);
  const entries = m.transactions
    .map((t) => ({
      id: t.id,
      date: t.createdAt,
      amount: t.pointsAwarded,
      label: t.description || t.type,
      type: t.type,
      balance: (balance += t.pointsAwarded),
    }))
    .reverse();
  const passes = [
    ...m.redemptions.map((r) => ({
      code: r.redemptionCode,
      name: r.reward.name,
      cost: r.cost ?? r.reward.pointsCost,
      kind: "reward",
      expires: r.expiresAt,
      source: r.source,
    })),
    ...m.offerRedemptions.map((r) => ({
      code: r.code,
      name: r.offer.name,
      kind: "offer",
      expires: r.expiresAt,
      minimum: parseOfferRules(r.offer.rulesJson).minBill,
    })),
  ];
  return Response.json({
    entries,
    passes: passes.filter((p) => !p.expires || p.expires > new Date()),
  });
}
export async function DELETE(req: Request) {
  const c = await workspace();
  if (!c) return denied();
  const { code, kind, userId } = await req.json();
  if (!code || !userId) return denied();
  const where = {
    membership: { userId, restaurantId: c.id },
    status: "PENDING",
  };
  const data = { status: "CANCELLED" };
  const updated =
    kind === "offer"
      ? await prisma.offerRedemption.updateMany({
          where: { ...where, code },
          data,
        })
      : await prisma.redemption.updateMany({
          where: { ...where, source: "POINTS", redemptionCode: code },
          data,
        });
  return Response.json({ success: !!updated.count });
}
