import { randomInt } from "node:crypto";
import prisma from "@/lib/prisma";
import { workspace, denied } from "@/lib/review";
const error = (error: string) => Response.json({ error }, { status: 400 });
export async function GET() {
  const c = await workspace();
  if (!c) return denied();
  const history = await prisma.campaign.findMany({
    where: { restaurantId: c.id },
    include: { messages: true },
    orderBy: { createdAt: "desc" },
  });
  const redemptions = await prisma.offerRedemption.findMany({
    where: { restaurantId: c.id, messageId: { not: null } },
  });
  return Response.json(
    history.map(({ messages, ...r }) => {
      const ids = new Set(messages.map((m) => m.id));
      const claims = redemptions.filter(
        (x) => x.messageId && ids.has(x.messageId),
      );
      const used = claims.filter((x) => x.status === "COMPLETED");
      return {
        ...r,
        audience: JSON.parse(r.audience),
        sent: messages.length,
        opened: messages.filter((m) => m.readAt || m.clickedAt).length,
        claimed: new Set(claims.map((x) => x.membershipId)).size,
        redeemed: used.length,
        revenue: used.reduce((a, x) => a + (x.billAmount || 0), 0),
      };
    }),
  );
}
export async function POST(req: Request) {
  const c = await workspace();
  if (!c) return denied();
  const {
    id,
    title,
    body,
    offerId,
    audience,
    send,
    holdout = 0,
  } = await req.json();
  if (
    ![0, 10, 20].includes(holdout) ||
    typeof send !== "boolean" ||
    typeof id !== "string" ||
    !/^[a-z0-9-]{20,60}$/i.test(id) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 100 ||
    typeof body !== "string" ||
    !body.trim() ||
    body.length > 1000 ||
    !Array.isArray(audience) ||
    !audience.length ||
    audience.length > 40 ||
    !audience.every((x) => typeof x === "string")
  )
    return error("Review the name, message and recipients.");
  const members = await prisma.membership.findMany({
    where: { id: { in: audience }, restaurantId: c.id },
    include: { user: true },
  });
  if (members.length !== audience.length) return denied();
  const offer = offerId
    ? await prisma.offer.findFirst({
        where: { restaurantId: c.id, id: offerId, isActive: true },
      })
    : null;
  if (
    offerId &&
    (!offer ||
      (offer.startsAt && offer.startsAt > new Date()) ||
      (offer.endsAt && offer.endsAt <= new Date()))
  )
    return error("Choose an active offer.");
  const size =
    members.length >= 5 && holdout
      ? Math.max(1, Math.round((members.length * holdout) / 100))
      : 0;
  const recipients = [...members];
  const control: string[] = [];
  if (send)
    while (control.length < size)
      control.push(recipients.splice(randomInt(recipients.length), 1)[0].id);
  const data = {
    control: JSON.stringify(control),
    title,
    body,
    offerId: offer?.id ?? null,
    audience: JSON.stringify(audience),
    sentAt: send ? new Date() : null,
    restaurantId: c.id,
  };
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.campaign.findUnique({ where: { id } });
      if (existing) {
        const result = await tx.campaign.updateMany({
          where: { id, restaurantId: c.id, sentAt: null },
          data,
        });
        if (!result.count) throw Error("Already sent");
      } else await tx.campaign.create({ data: { id, ...data } });
      if (send)
        await tx.message.createMany({
          data: recipients.map((m) => ({
            membershipId: m.id,
            restaurantId: c.id,
            campaignId: id,
            kind: "CAMPAIGN",
            title,
            body:
              body.replaceAll("{name}", () => m.user.name || "there") +
              (offer ? " · " + offer.name : ""),
            ctaHref:
              "/c/" +
              c.id +
              (offer ? "?campaign=" + id + "&offer=" + offer.id : ""),
            ctaLabel: offer ? "View offer" : "Open wallet",
          })),
        });
    });
    return Response.json({ success: true, delivered: recipients.length });
  } catch {
    return error(
      "Could not save. Refresh Messaging to check whether this was already sent.",
    );
  }
}
