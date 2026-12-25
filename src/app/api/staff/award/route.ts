import { automatic } from "@/lib/journeys";
import { workspace, newCode, denied } from "@/lib/review";
import { preview, stampsFor, Rule, Line } from "@/lib/club";
import { getTierConfig, getCurrentTier } from "@/lib/tiers";
import prisma from "@/lib/prisma";
class Problem extends Error {}
export async function POST(req: Request) {
  const c = await workspace();
  if (!c) return denied();
  const { restaurantId, member, items, code, key } = await req.json();
  if (
    restaurantId !== c.id ||
    typeof member !== "string" ||
    typeof key !== "string" ||
    !/^[a-zA-Z0-9-]{16,64}$/.test(key) ||
    (code && typeof code !== "string")
  )
    return denied();
  const bad = (error: string) => Response.json({ error }, { status: 400 });
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 50 ||
    items.some(
      (x) =>
        !x ||
        typeof x.id !== "string" ||
        !Number.isInteger(x.qty) ||
        x.qty < 1 ||
        x.qty > 20,
    ) ||
    new Set(items.map((x) => x.id)).size !== items.length
  )
    return bad("Select valid items and quantities.");
  const reference = "sale:" + c.id + ":" + key;
  try {
    const result = await prisma.$transaction(
      async (db) => {
        const lock = await db.membership.updateMany({
          where: { id: member, restaurantId },
          data: { updatedAt: new Date() },
        });
        if (!lock.count)
          throw new Problem("Select a member of this restaurant.");
        const existing = await db.transaction.findUnique({
          where: { reference },
        });
        if (existing) {
          if (existing.membershipId !== member)
            throw new Problem("Order already submitted.");
          return {
            id: existing.id,
            repeat: true,
            receipt: JSON.parse(existing.receipt!),
          };
        }
        const m = await db.membership.findUniqueOrThrow({
          where: { id: member },
          include: {
            restaurant: {
              include: {
                menuItems: true,
                rewards: { where: { isActive: true } },
              },
            },
          },
        });
        const s = m.restaurant;
        const lines: Line[] = items.map(
          ({ id, qty }: { id: string; qty: number }) => {
            const x = s.menuItems.find((i) => i.id === id);
            if (!x) throw new Problem("Menu changed. Refresh checkout.");
            return { id, qty, name: x.name, price: x.price };
          },
        );
        const now = new Date();
        const v = code
          ? await db.offerRedemption.findFirst({
              where: {
                membershipId: member,
                restaurantId,
                code,
                status: "PENDING",
              },
              include: { offer: true },
            })
          : null;
        if (
          code &&
          (!v ||
            (v.expiresAt && v.expiresAt <= now) ||
            !v.offer.isActive ||
            (v.offer.endsAt && v.offer.endsAt <= now) ||
            (v.offer.startsAt && v.offer.startsAt > now))
        )
          throw new Problem("Voucher unavailable for this customer.");
        const tier = getCurrentTier(
          m.lifetimePointsEarned,
          getTierConfig(s.tierConfig),
        );
        const q = preview(lines, s, tier.multiplier, v?.offer);
        if (q.gross < q.minimum || q.net <= 0)
          throw new Problem("Check the minimum bill and amount payable.");
        if (v)
          await db.offerRedemption.update({
            where: { id: v.id, status: "PENDING" },
            data: {
              billAmount: q.gross,
              discount: v.offer.type === "FREE_ITEM" ? null : q.discount,
              status: "COMPLETED",
              completedAt: now,
            },
          });
        const visitNumber =
          1 +
          (await db.transaction.count({
            where: { membershipId: member, type: "EARN" },
          }));
        const rule = JSON.parse(s.stampRule || "null") as Rule | null;
        const { stamps, cycles, left } = stampsFor(rule, lines, m.stamps);
        const bonus = q.bonus + (visitNumber === 1 ? s.welcomeBonus : 0);
        const receipt = {
          lines,
          ...q,
          bonus,
          stamps,
          cycles,
          offer: v?.offer.name,
        };
        const sale = await db.transaction.create({
          data: {
            membershipId: member,
            reference,
            type: "EARN",
            billAmount: q.net,
            pointsAwarded: q.points,
            visitNumber,
            receipt: JSON.stringify(receipt),
          },
        });
        await db.membership.update({
          where: { id: member },
          data: {
            pointsBalance: { increment: q.points + bonus },
            lifetimePointsEarned: { increment: q.points },
            stamps: left,
            stampCycles: { increment: cycles },
          },
        });
        if (bonus)
          await db.transaction.create({
            data: {
              membershipId: member,
              billAmount: 0,
              pointsAwarded: bonus,
              type: "BONUS",
              description: "Visit bonus",
              expiresAt:
                visitNumber === 1 && s.bonusExpiryDays
                  ? new Date(+now + s.bonusExpiryDays * 86400000)
                  : null,
            },
          });
        const gifts = Array.from({ length: cycles }, () => ({
          id: rule!.rewardId,
          source: "STAMP",
        }));
        if (
          s.milestoneEvery &&
          visitNumber % s.milestoneEvery === 0 &&
          s.milestoneRewardId &&
          s.rewards.some((r) => r.id === s.milestoneRewardId)
        )
          gifts.push({ id: s.milestoneRewardId, source: "MILESTONE" });
        if (gifts.some((g) => !s.rewards.some((r) => r.id === g.id)))
          throw new Problem("The owner needs to update the stamp reward.");
        if (gifts.length) {
          await db.redemption.createMany({
            data: gifts.map((g) => ({
              membershipId: member,
              rewardId: g.id,
              cost: 0,
              source: g.source,
              redemptionCode: newCode(),
            })),
          });
          await db.transaction.createMany({
            data: gifts.map((g) => ({
              membershipId: member,
              visitNumber,
              billAmount: 0,
              type: "MILESTONE",
              pointsAwarded: 0,
              description:
                (g.source === "STAMP" ? "Stamp card" : "Visit milestone") +
                " · " +
                s.rewards.find((r) => r.id === g.id)!.name,
            })),
          });
        }
        await db.message.create({
          data: {
            membershipId: member,
            restaurantId,
            title:
              "Visit " + visitNumber + " · +" + (q.points + bonus) + " points",
            body:
              "₹" +
              q.net +
              " · " +
              stamps +
              " stamps. " +
              (gifts.length ? gifts.length + " free reward(s) ready. " : "") +
              "Rate your order for " +
              s.normalFeedbackBonusPoints +
              " or " +
              s.enhancedFeedbackBonusPoints +
              " points.",
            ctaHref: "/c/" + restaurantId + "?rate=" + sale.id,
            ctaLabel: "Rate visit",
          },
        });
        return { id: sale.id, receipt, repeat: false };
      },
      { timeout: 12000 },
    );
    if (!result.repeat)
      await automatic(c.id, ["welcome", "thanks", "goal"], member);
    return Response.json(result);
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e);
    return bad(
      e instanceof Problem
        ? e.message
        : "Checkout failed. Refresh and retry the same order.",
    );
  }
}
