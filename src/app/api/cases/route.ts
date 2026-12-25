import prisma from "@/lib/prisma";
import { workspace, denied } from "@/lib/review";
import { randomUUID } from "node:crypto";
async function owner(req: Request) {
  const c = await workspace();
  return c && req.headers.get("x-owner-pin") === c.dashboardPin ? c : null;
}
export async function GET(req: Request) {
  const c = await owner(req);
  if (!c) return denied();
  const rows = await prisma.transaction.findMany({
    where: {
      type: "EARN",
      hasFeedback: true,
      membership: { restaurantId: c.id },
    },
    include: {
      feedbackCase: true,
      membership: { select: { user: { select: { name: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  const menu = await prisma.menuItem.findMany({
    where: { restaurantId: c.id },
  });
  const names = new Map(menu.map((i) => [i.id, i.name]));
  const offers = await prisma.offer.findMany({
    where: { restaurantId: c.id, isActive: true },
    select: { id: true, name: true, startsAt: true, endsAt: true },
  });
  const now = new Date();
  return Response.json({
    offers: offers.filter(
      (x) =>
        (!x.startsAt || x.startsAt <= now) && (!x.endsAt || x.endsAt > now),
    ),
    items: rows
      .map((r) => {
        const f = JSON.parse(r.feedbackData || "{}"),
          s = r.feedbackCase;
        return {
          id: r.id,
          name: r.membership.user.name,
          bill: r.billAmount,
          date: r.createdAt,
          submitted: f.submitted || r.createdAt,
          score: f.overallRating, itemRatings:(f.items||[]).map((i:any)=>names.get(i.id)+" · "+i.score+"/5"+(i.issue?" · "+i.issue:"")),
          ratings: f.ratings,
          comment: f.comment,
          mode: f.feedbackMode,
          points: f.points,
          likes: (f.favoriteDishIds || []).map((id: string) => names.get(id)),
          issues: (f.issueDishIds || []).map((id: string) => names.get(id)),
          details: Object.values(f.microIssues || {})
            .flat()
            .filter((v) => typeof v === "string"),
          status: s?.status || "New",
          urgent: s?.urgent || false,
          note: s?.note || "",
          revision: s?.revision || 0,
          replies: JSON.parse(s?.replies || "[]"),
        };
      })
      .sort(
        (a, b) =>
          +b.urgent - +a.urgent ||
          +new Date(b.submitted) - +new Date(a.submitted),
      ),
  });
}
export async function POST(req: Request) {
  const c = await owner(req);
  if (!c) return denied();
  const { id, status, urgent, note, reply, revision, offerId } =
    await req.json();
  const fail = (error: string) => Response.json({ error }, { status: 409 });
  if (
    typeof id !== "string" ||
    !["New", "In progress", "Resolved"].includes(status) ||
    typeof urgent !== "boolean" ||
    typeof note !== "string" ||
    note.length > 600 ||
    typeof reply !== "string" ||
    reply.length > 600 ||
    !Number.isInteger(revision) ||
    (offerId && (!reply.trim() || typeof offerId !== "string"))
  )
    return fail("Check your case details.");
  try {
    return await prisma.$transaction(async (tx) => {
      const visit = await tx.transaction.findFirst({
        where: {
          id,
          type: "EARN",
          hasFeedback: true,
          membership: { restaurantId: c.id },
        },
        include: { feedbackCase: true },
      });
      if (!visit) return denied();
      if ((visit.feedbackCase?.revision || 0) !== revision)
        return fail("Feedback has changed. Refresh before editing.");
      const replies = JSON.parse(visit.feedbackCase?.replies || "[]");
      const now = new Date();
      const offer = offerId
        ? await tx.offer.findFirst({
            where: { id: offerId, restaurantId: c.id, isActive: true },
          })
        : null;
      if (
        offerId &&
        (!offer ||
          (offer.startsAt && offer.startsAt > now) ||
          (offer.endsAt && offer.endsAt <= now))
      )
        return fail("Choose an active voucher.");
      if (reply.trim())
        replies.push({ text: reply.trim(), date: now, offer: offer?.name });
      const data = {
        status,
        urgent: status === "Resolved" ? false : urgent,
        note,
        replies: JSON.stringify(replies),
        revision: revision + 1,
      };
      if (revision) {
        const lock = await tx.feedbackCase.updateMany({
          where: { visitId: id, revision },
          data,
        });
        if (!lock.count) return fail("Already updated. Refresh to check.");
      } else await tx.feedbackCase.create({ data: { visitId: id, ...data } });
      if (reply.trim()) {
        const campaignId = offer ? randomUUID() : null;
        const title =
          "Reply to your feedback · ₹" + visit.billAmount + " visit";
        if (campaignId && offer)
          await tx.campaign.create({
            data: {
              id: campaignId,
              restaurantId: c.id,
              title,
              body: reply.trim(),
              audience: JSON.stringify([visit.membershipId]),
              offerId: offer.id,
              sentAt: now,
            },
          });
        await tx.message.create({
          data: {
            membershipId: visit.membershipId,
            restaurantId: c.id,
            campaignId,
            kind: offer ? "OFFER" : "SYSTEM",
            title,
            body: reply.trim() + (offer ? " · " + offer.name : ""),
            ctaHref:
              "/c/" +
              c.id +
              (offer ? "?campaign=" + campaignId + "&offer=" + offer.id : ""),
            ctaLabel: offer ? "View offer" : "Open wallet",
          },
        });
      }
      return Response.json({ success: true });
    });
  } catch {
    return fail(
      "Unable to save. Refresh and check the reply history before retrying.",
    );
  }
}
