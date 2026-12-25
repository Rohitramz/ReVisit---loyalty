import prisma from "./prisma";
import { randomUUID } from "node:crypto";
import type { Journey } from "@prisma/client";
import { parseOfferRules } from "./offer-rules";
export const day = 86400000;
export const templates = [
  {
    kind: "welcome",
    title: "First visit",
    threshold: 1,
    max: 1,
    unit: "visit",
    body: "Welcome, {name}! Thanks for your first visit.",
  },
  {
    kind: "away",
    title: "Win back a regular",
    threshold: 30,
    max: 365,
    unit: "days since last visit",
    body: "We miss you, {name}. Come back for a coffee soon!",
  },
  {
    kind: "goal",
    title: "Reward within reach",
    threshold: 80,
    max: 99,
    unit: "% of next reward",
    body: "Hi {name}, you’re getting close to your next reward. Check your wallet.",
  },
  {
    kind: "recover",
    title: "Service recovery",
    threshold: 2,
    max: 5,
    unit: "stars or below",
    body: "Sorry we fell short, {name}. We’ve flagged your feedback for the manager.",
  },
  {
    kind: "thanks",
    title: "Loyalty milestone",
    threshold: 10,
    max: 100,
    unit: "visits per thank-you",
    body: "Thanks for coming back, {name}! We appreciate your loyalty.",
  },
  {
    kind: "expiry",
    title: "Voucher reminder",
    threshold: 2,
    max: 30,
    unit: "days until expiry",
    body: "Hi {name}, your voucher expires soon. Check your active codes.",
  },
];
export async function snapshot(id: string) {
  return prisma.restaurant.findUniqueOrThrow({
    where: { id },
    include: {
      journeys: true,
      menuItems: true,
      rewards: { orderBy: { pointsCost: "asc" } },
      offers: true,
      memberships: {
        include: {
          user: { select: { name: true } },
          messages: true,
          redemptions: { include: { reward: true } },
          offerRedemptions: { include: { offer: true } },
          transactions: {
            orderBy: { createdAt: "asc" },
            include: { feedbackCase: true },
          },
        },
      },
    },
  });
}
type Cafe = Awaited<ReturnType<typeof snapshot>>;
export function usable(o: Cafe["offers"][number], now: number) {
  return (
    o.isActive &&
    (!o.startsAt || +o.startsAt <= now) &&
    (!o.endsAt || +o.endsAt > now)
  );
}
export function candidates(
  c: Cafe,
  r: Journey,
  member?: string,
  event?: string,
) {
  const now = Date.now(),
    n = r.threshold,
    offer = c.offers.find((o) => o.id === r.offerId && usable(o, now));
  if (r.offerId && !offer) return [];
  const rules = parseOfferRules(offer?.rulesJson ?? null);
  const used = c.memberships
    .flatMap((m) => m.offerRedemptions)
    .filter(
      (v) =>
        v.offerId === r.offerId &&
        (v.status === "COMPLETED" ||
          (v.status === "PENDING" && (!v.expiresAt || +v.expiresAt > now))),
    );
  const matches = [];
  for (const m of c.memberships) {
    if (member && member !== m.id) continue;
    if (
      offer &&
      used.filter((v) => v.membershipId === m.id).length >=
        (rules.maxUsesPerMember ?? 1)
    )
      continue;
    const visits = m.transactions.filter(
        (t) => t.type === "EARN" && t.billAmount > 0,
      ),
      last = visits.at(-1);
    if (!last) continue;
    let key = "",
      visit = "";
    if (r.kind === "welcome" && visits.length === 1) key = last.id;
    if (r.kind === "away" && now - +last.createdAt >= n * day) key = last.id;
    if (r.kind === "thanks" && visits.length % n === 0) key = last.id;
    if (r.kind === "goal") {
      const goal = c.rewards.find(
        (x) => x.isActive && x.pointsCost > m.pointsBalance,
      );
      if (goal && m.pointsBalance * 100 >= goal.pointsCost * n) key = goal.id;
    }
    if (r.kind === "recover") {
      const review = visits
        .filter(
          (t) =>
            t.hasFeedback &&
            (!event || t.id === event) &&
            t.feedbackCase?.status !== "Resolved" &&
            JSON.parse(t.feedbackData || "{}").overallRating <= n,
        )
        .sort(
          (a, b) =>
            +new Date(JSON.parse(b.feedbackData!).submitted || b.createdAt) -
            +new Date(JSON.parse(a.feedbackData!).submitted || a.createdAt),
        )[0];
      if (review) key = visit = review.id;
    }
    if (r.kind === "expiry") {
      const pending = m.offerRedemptions
        .filter(
          (v) =>
            v.status === "PENDING" &&
            usable(v.offer, now) &&
            v.expiresAt &&
            +v.expiresAt > now &&
            +v.expiresAt <= now + n * day,
        )
        .sort((a, b) => +a.expiresAt! - +b.expiresAt!)
        .find(
          (v) =>
            !m.messages.some(
              (msg) => msg.triggerKey === "expiry:" + m.id + ":" + v.id,
            ),
        );
      if (pending) key = pending.id;
    }
    const triggerKey = [r.kind, m.id, key].join(":");
    if (key && !m.messages.some((x) => x.triggerKey === triggerKey))
      matches.push({
        id: m.id,
        name: m.user.name || "Guest",
        triggerKey,
        visit,
      });
  }
  return rules.maxUsesTotal != null
    ? matches.slice(0, Math.max(0, rules.maxUsesTotal - used.length))
    : matches;
}
export async function run(
  id: string,
  kinds: string[],
  member?: string,
  event?: string,
) {
  if (
    !(await prisma.journey.count({
      where: { restaurantId: id, kind: { in: kinds }, enabled: true },
    }))
  )
    return 0;
  const c = await snapshot(id);
  let count = 0;
  for (const r of c.journeys.filter(
    (x) => x.enabled && kinds.includes(x.kind),
  )) {
    const picks = candidates(c, r, member, event);
    if (!picks.length) continue;
    const title = templates.find((x) => x.kind === r.kind)!.title,
      offer = c.offers.find((o) => o.id === r.offerId);
    count += await prisma.$transaction(async (db) => {
      const campaignId = randomUUID();
      await db.campaign.create({
        data: {
          id: campaignId,
          restaurantId: id,
          body: r.body,
          title,
          offerId: r.offerId,
          sentAt: new Date(),
          audience: JSON.stringify(picks.map((m) => m.id)),
        },
      });
      const inserted = await db.message.createMany({
        skipDuplicates: true,
        data: picks.map((m) => ({
          triggerKey: m.triggerKey,
          restaurantId: id,
          membershipId: m.id,
          campaignId,
          title,
          kind: "CAMPAIGN",
          body:
            r.body.replaceAll("{name}", () => m.name) +
            (offer ? " · " + offer.name : ""),
          ctaLabel: offer ? "View offer" : "Open wallet",
          ctaHref:
            "/c/" +
            id +
            (offer ? "?campaign=" + campaignId + "&offer=" + offer.id : ""),
        })),
      });
      if (!inserted.count) {
        await db.campaign.delete({ where: { id: campaignId } });
        return 0;
      }
      if (r.kind === "recover") {
        const delivered = await db.message.findMany({ where: { campaignId } });
        for (const p of picks.filter((p) =>
          delivered.some((d) => d.membershipId === p.id),
        )) {
          await db.feedbackCase.upsert({
            where: { visitId: p.visit },
            create: { visitId: p.visit, urgent: true },
            update: { urgent: true, revision: { increment: 1 } },
          });
        }
      }
      return inserted.count;
    });
  }
  return count;
}
export async function automatic(
  id: string,
  kinds: string[],
  member?: string,
  event?: string,
) {
  try {
    await run(id, kinds, member, event);
  } catch (e) {
    console.error("Journey delivery failed", e);
  }
}
