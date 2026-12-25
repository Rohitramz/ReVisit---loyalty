import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { workspace, denied } from "@/lib/review";
import { getTierConfig, getCurrentTier } from "@/lib/tiers";
import { numberFor, Rule, Receipt, ItemRating } from "@/lib/club";
import { parseOfferRules } from "@/lib/offer-rules";
export async function cardData(
  uid: string,
  c: NonNullable<Awaited<ReturnType<typeof workspace>>>,
) {
  const rows = await prisma.membership.findMany({
    where: { userId: uid, restaurantId: { in: c.cafes.map((x) => x.id) } },
    include: {
      user: true,
      restaurant: {
        include: {
          menuItems: true,
          rewards: {
            where: { isActive: true },
            orderBy: { pointsCost: "asc" },
          },
          offers: {
            where: { isActive: true },
            include: {
              redemptions: {
                select: { membershipId: true, status: true, expiresAt: true },
              },
            },
          },
        },
      },
      transactions: { orderBy: { createdAt: "desc" } },
      messages: { orderBy: { createdAt: "desc" } },
      redemptions: { where: { status: "PENDING" }, include: { reward: true } },
      offerRedemptions: {
        where: { status: "PENDING" },
        include: { offer: true },
      },
    },
  });

  const now = new Date();
  const cards = rows
    .map((m) => {
      const s = m.restaurant,
        tiers = getTierConfig(s.tierConfig);
      const offers = s.offers
        .filter(
          (o) =>
            (!o.startsAt || o.startsAt <= now) && (!o.endsAt || o.endsAt > now),
        )
        .filter((o) => {
          const used = o.redemptions.filter(
            (x) =>
              x.status === "COMPLETED" ||
              (x.status === "PENDING" && (!x.expiresAt || x.expiresAt > now)),
          );
          const r = parseOfferRules(o.rulesJson);
          return (
            used.length < (r.maxUsesTotal ?? Infinity) &&
            used.filter((x) => x.membershipId === m.id).length <
              (r.maxUsesPerMember ?? 1)
          );
        })
        .map(({ redemptions, ...o }) => o);
      return {
        id: s.id,
        name: s.name,
        customer: m.user.name || "Guest",
        uid,
        phone: m.user.phoneNumber,
        member: m.id,
        number: numberFor(m.id),
        points: m.pointsBalance,
        tier: getCurrentTier(m.lifetimePointsEarned, tiers),
        tiers,
        lifetime: m.lifetimePointsEarned,
        stamps: m.stamps,
        cycles: m.stampCycles,
        rule: JSON.parse(s.stampRule || "null") as Rule | null,
        menu: s.menuItems,
        rewards: s.rewards,
        offers,
        pointsPerCurrencyUnit: s.pointsPerCurrencyUnit,
        currencyUnit: s.currencyUnit,
        normal: s.normalFeedbackBonusPoints,
        enhanced: s.enhancedFeedbackBonusPoints,
        milestone: s.milestoneEvery,
        messages: m.messages,
        tickets: [
          ...m.redemptions
            .filter((r) => r.reward.isActive)
            .map((r) => ({
              kind: "reward",
              name: r.reward.name,
              code: r.redemptionCode,
              cost: r.cost ?? r.reward.pointsCost,
              source: r.source,
              expires: r.expiresAt,
              offer: null,
            })),
          ...m.offerRedemptions
            .filter(
              (x) =>
                x.offer.isActive && (!x.offer.endsAt || x.offer.endsAt > now),
            )
            .map((r) => ({
              kind: "offer",
              name: r.offer.name,
              code: r.code,
              cost: 0,
              source: "Offer",
              expires: r.expiresAt,
              offer: r.offer,
            })),
        ].filter((r) => !r.expires || r.expires > now),
        activity: m.transactions.map((t) => ({
          id: t.id,
          at: +t.createdAt,
          type: t.type,
          points: t.pointsAwarded,
          bill: t.billAmount,
          description: t.description,
          done: t.hasFeedback,
          feedback: JSON.parse(t.feedbackData || "null") as {
            items?: ItemRating[];
            comment?: string;
            overallRating: number;
          } | null,
          receipt: JSON.parse(t.receipt || "null") as Receipt | null,
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return { cards, current: c.id };
}
