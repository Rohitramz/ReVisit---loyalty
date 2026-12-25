import { workspace, denied } from "@/lib/review";
import { report } from "@/lib/retention";
import { templates, run, usable } from "@/lib/journeys";
import prisma from "@/lib/prisma";
async function owner(req: Request) {
  const c = await workspace();
  return c && req.headers.get("x-owner-pin") === c.dashboardPin ? c : null;
}
export async function GET(req: Request) {
  const c = await owner(req);
  if (!c) return denied();
  const days = Number(new URL(req.url).searchParams.get("days"));
  return Response.json(
    await report(c.id, [7, 14, 30].includes(days) ? days : 7),
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  const c = await owner(req);
  if (!c) return denied();
  const {
    action,
    id,
    retail,
    unitCost,
    kind,
    threshold,
    body,
    enabled,
    offerId,
  } = await req.json();
  const error = (error: string) => Response.json({ error }, { status: 400 });
  if (action === "cost") {
    if (
      typeof id !== "string" ||
      ![retail, unitCost].every(
        (x) => x === null || (Number.isFinite(x) && x >= 0 && x <= 1000000),
      )
    )
      return error("Check both prices.");
    const result = await prisma.reward.updateMany({
      where: { id, restaurantId: c.id },
      data: { retail, unitCost },
    });
    return result.count ? Response.json({ success: true }) : denied();
  }
  const t = templates.find((x) => x.kind === kind);
  if (!t) return error("Unknown journey.");
  if (action === "run") return Response.json({ sent: await run(c.id, [kind]) });
  if (
    action !== "save" ||
    typeof enabled !== "boolean" ||
    !Number.isInteger(threshold) ||
    threshold < 1 ||
    threshold > t.max ||
    typeof body !== "string" ||
    !body.trim() ||
    body.length > 600
  )
    return error("Check threshold and message.");
  if (offerId) {
    if (typeof offerId !== "string" || kind === "expiry") return denied();
    const o = await prisma.offer.findFirst({
      where: { id: offerId, restaurantId: c.id },
    });
    if (!o || !usable(o, Date.now())) return error("Choose a current offer.");
  }
  const data = { threshold, body, enabled, offerId: offerId || null };
  await prisma.journey.upsert({
    where: { restaurantId_kind: { restaurantId: c.id, kind } },
    update: data,
    create: { ...data, restaurantId: c.id, kind },
  });
  return Response.json({ success: true });
}
