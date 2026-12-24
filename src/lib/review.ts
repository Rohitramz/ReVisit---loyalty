import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import prisma from "./prisma";

export const cookieName = "rv_review";
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export const newCode = () => randomBytes(5).toString("hex").toUpperCase();
export async function workspace() {
  const key = (await cookies()).get(cookieName)?.value;
  if (!key) return null;
  return prisma.restaurant.findFirst({
    where: { reviewHash: digest(key), reviewUntil: { gt: new Date() } },
    select: { id: true, dashboardPin: true },
  });
}
export const denied = () =>
  Response.json(
    {
      error: "Open ReVisit from Home to start a sample session.",
      success: false,
    },
    { status: 403 },
  );
export async function allow(
  request: Request,
  scope: string,
  restaurant?: string,
) {
  const cafe = await workspace();
  if (!cafe || (restaurant !== undefined && restaurant !== cafe.id))
    return false;
  const query = new URL(request.url).searchParams;
  const data = ["GET", "DELETE"].includes(request.method)
    ? {}
    : await request
        .clone()
        .json()
        .catch(() => null);
  if (!data || typeof data !== "object") return false;
  for (const id of [data.restaurantId, query.get("restaurantId")]) {
    if (id != null && id !== cafe.id) return false;
  }
  if (scope === "customer") {
    const userId = request.method === "GET" ? query.get("userId") : data.userId;
    if (
      typeof userId !== "string" ||
      !(await prisma.membership.findUnique({
        where: { userId_restaurantId: { userId, restaurantId: cafe.id } },
      }))
    )
      return false;
  }
  if (scope === "staff") {
    if (data.restaurantId !== cafe.id) return false;
    if (
      data.phone !== undefined &&
      (typeof data.phone !== "string" ||
        !(await prisma.membership.findFirst({
          where: { restaurantId: cafe.id, user: { phoneNumber: data.phone } },
        })))
    )
      return false;
  }
  if (
    scope === "dashboard" &&
    !restaurant &&
    (data.restaurantId ?? query.get("restaurantId")) !== cafe.id
  )
    return false;
  if (
    data.milestoneRewardId &&
    !(await prisma.reward.findFirst({
      where: { id: data.milestoneRewardId, restaurantId: cafe.id },
    }))
  )
    return false;
  return true;
}
