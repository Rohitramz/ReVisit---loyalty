import { snapshot, templates, candidates, day, usable } from "./journeys";
import prisma from "./prisma";
import { computeRawMetrics, scoreAndSegmentAll } from "./segmentation";
import { getTierConfig, getCurrentTier } from "./tiers";
export async function report(id: string, days: number) {
  const now = Date.now(),
    c = await snapshot(id);
  const offers = c.offers
    .filter((o) => usable(o, now))
    .map(({ id, name, isActive }) => ({ id, name, isActive }));
  const messages = c.memberships.flatMap((m) => m.messages);
  const journeys = templates.map((t) => {
    const r = c.journeys.find((x) => x.kind === t.kind) ?? {
      restaurantId: id,
      kind: t.kind,
      threshold: t.threshold,
      body: t.body,
      enabled: false,
      offerId: null,
    };
    const log = messages
      .filter((m) => m.triggerKey?.startsWith(t.kind + ":"))
      .sort((a, b) => +b.createdAt - +a.createdAt);
    return {
      ...t,
      ...r,
      eligible: candidates(c, r).map((m) => m.name),
      sent: log.length,
      log: log.map((x) => ({
        name: c.memberships.find((m) => m.id === x.membershipId)?.user.name,
        time: +x.createdAt,
        opened: !!(x.readAt || x.clickedAt),
      })),
    };
  });
  const members = c.memberships.map((m) => ({
    ...m,
    visits: m.transactions.filter((t) => t.type === "EARN" && t.billAmount > 0),
  }));
  const segments = scoreAndSegmentAll(
    members.map((m) => computeRawMetrics(m.id, new Date(now), m.visits)),
  );
  const tiers = getTierConfig(c.tierConfig);
  const people = members.map((m) => {
    const times = m.visits.map((t) => +t.createdAt);
    const gaps = times
      .slice(1)
      .map((t, i) => (t - times[i]) / day)
      .sort((a, b) => a - b);
    const usual =
      gaps.length >= 2
        ? (gaps[Math.floor(gaps.length / 2)] +
            gaps[Math.floor((gaps.length - 1) / 2)]) /
          2
        : null;
    const since = times.length ? Math.floor((now - times.at(-1)!) / day) : null;
    const reviews = m.visits
      .filter((t) => t.hasFeedback)
      .map((t) => {
        const f = JSON.parse(t.feedbackData || "{}");
        return {
          at: +new Date(f.submitted || t.createdAt),
          score: Number(f.overallRating),
          items: (f.items || []) as import("./club").ItemRating[],
          likes: (f.favoriteDishIds as string[]) || [],
          issues: (f.issueDishIds as string[]) || [],
          open: t.feedbackCase?.status !== "Resolved",
        };
      });
    const timeline = [
      ...m.transactions.map((t) => ({
        at: +t.createdAt,
        label:
          t.type === "EARN"
            ? "Visit · ₹" + t.billAmount
            : t.description || t.type,
        detail: (t.pointsAwarded > 0 ? "+" : "") + t.pointsAwarded + " pts",
      })),
      ...reviews.map((r) => ({
        at: r.at,
        label: "Feedback · " + r.score + "/5",
        detail: r.open ? "Open" : "Resolved",
      })),
      ...m.messages.map((x) => ({
        at: +x.createdAt,
        label: x.title,
        detail: x.readAt || x.clickedAt ? "Opened" : "Delivered",
      })),
      ...m.offerRedemptions.flatMap((v) => [
        { at: +v.createdAt, label: v.offer.name, detail: "Claimed" },
        ...(v.completedAt
          ? [{ at: +v.completedAt, label: v.offer.name, detail: "Redeemed" }]
          : []),
      ]),
    ].sort((a, b) => b.at - a.at);
    const sent = m.messages.filter((v) => v.campaignId),
      used = new Set(
        m.offerRedemptions
          .filter((v) => v.status === "COMPLETED" && v.messageId)
          .map((v) => v.messageId),
      );
    const fav = c.menuItems
      .map((d) => ({
        name: d.name,
        n: reviews.filter((r) => r.likes.includes(d.id)).length,
      }))
      .sort((a, b) => b.n - a.n)[0];
    return {
      name: m.user.name || "Guest",
      stamps: m.stamps,
      cycles: m.stampCycles,
      id: m.id,
      segment: segments.find((x) => x.id === m.id)?.segment,
      tier: getCurrentTier(m.lifetimePointsEarned, tiers).name,
      since,
      usual,
      spend: m.visits.reduce((s, t) => s + t.billAmount, 0),
      visits: times.length,
      active: m.offerRedemptions.filter(
        (v) =>
          v.status === "PENDING" &&
          usable(v.offer, now) &&
          (!v.expiresAt || +v.expiresAt > now),
      ).length,
      open: reviews.filter((r) => r.open).length,
      avg: reviews.length
        ? reviews.reduce((s, r) => s + r.score, 0) / reviews.length
        : null,
      fav: fav?.n ? fav.name : null,
      sent: sent.length,
      used: sent.filter((x) => used.has(x.id)).length,
      reviews,
      timeline,
    };
  });
  const dishes = c.menuItems
    .map((d) => {
      const likes = people
        .filter((p) => p.reviews.some((r) => r.likes.includes(d.id)))
        .map((p) => p.id);
      const issues = people
        .filter((p) => p.reviews.some((r) => r.issues.includes(d.id)))
        .map((p) => p.id);
      const relevant = people.flatMap((p) =>
        p.reviews.flatMap((r) => r.items.filter((i) => i.id === d.id)),
      );
      const bought = members
        .flatMap((m) =>
          m.visits.flatMap(
            (v) =>
              (JSON.parse(v.receipt || "null")?.lines ||
                []) as import("./club").Line[],
          ),
        )
        .filter((l) => l.id === d.id)
        .reduce((n, l) => n + l.qty, 0);
      return {
        name: d.name,
        id: d.id,
        likes,
        issues,
        bought,
        rated: relevant.length,
        reasons: relevant.map((i) => i.issue).filter(Boolean),
        stars: [5, 4, 3, 2, 1].map(
          (v) => relevant.filter((i) => i.score === v).length,
        ),
        score: relevant.length
          ? relevant.reduce((s, r) => s + r.score, 0) / relevant.length
          : null,
      };
    })
    .sort(
      (a, b) =>
        b.likes.length + b.issues.length - a.likes.length - a.issues.length,
    );
  const vouchers = members.flatMap((m) => m.offerRedemptions);
  const history = await prisma.campaign.findMany({
    where: { restaurantId: id, sentAt: { not: null } },
    orderBy: { sentAt: "desc" },
  });
  const results = history.map((h) => {
    const start = +h.sentAt!,
      end = start + days * day;
    const sent = messages.filter((x) => x.campaignId === h.id),
      ids = new Set(sent.map((x) => x.id));
    const control: string[] = JSON.parse(h.control);
    const returns = (group: string[]) =>
      members.filter(
        (m) =>
          group.includes(m.id) &&
          m.visits.some((t) => +t.createdAt > start && +t.createdAt <= end),
      ).length;
    const claims = vouchers.filter(
      (v) => ids.has(v.messageId || "") && +v.createdAt <= end,
    );
    const used = claims.filter((v) => v.completedAt && +v.completedAt <= end);
    const priced = used.filter(
      (v) => v.billAmount != null && v.discount != null,
    );
    return {
      title: h.title,
      id: h.id,
      start,
      complete: end <= now,
      sent: sent.length,
      opened: sent.filter((x) =>
        [x.clickedAt, x.readAt].some((t) => t && +t <= end),
      ).length,
      claimed: new Set(claims.map((x) => x.membershipId)).size,
      redeemed: new Set(used.map((x) => x.membershipId)).size,
      returned: returns(sent.map((x) => x.membershipId)),
      control: control.length,
      controlReturned: returns(control),
      gross: priced.reduce((a, v) => a + v.billAmount!, 0),
      discount: priced.reduce((a, v) => a + v.discount!, 0),
      missing: used.length - priced.length,
    };
  });
  const all = members.flatMap((m) => m.transactions);
  const fulfilled = members
    .flatMap((m) => m.redemptions)
    .filter((r) => r.status === "COMPLETED");
  const used = vouchers.filter((v) => v.status === "COMPLETED");
  const economics = {
    issued: all.reduce((a, t) => a + Math.max(t.pointsAwarded, 0), 0),
    redeemed: all
      .filter((t) => t.type === "REDEEM")
      .reduce((a, t) => a - t.pointsAwarded, 0),
    balance: members.reduce((a, m) => a + m.pointsBalance, 0),
    count: fulfilled.length,
    cost: fulfilled.reduce((a, t) => a + (t.fulfilledCost ?? 0), 0),
    discount: used.reduce((a, t) => a + (t.discount ?? 0), 0),
    missing:
      fulfilled.filter((t) => t.fulfilledCost == null).length +
      used.filter((t) => t.discount == null).length,
    rate: c.pointsPerCurrencyUnit,
    unit: c.currencyUnit,
    bills: members.map((m) => m.visits.map((v) => v.billAmount)),
    tiers,
    rewards: c.rewards.map(
      ({ id, name, pointsCost, retail, unitCost, isActive }) => ({
        id,
        name,
        pointsCost,
        retail,
        unitCost,
        isActive,
      }),
    ),
  };
  return { offers, journeys, people, dishes, results, economics };
}
