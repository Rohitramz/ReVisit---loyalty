import { allow, denied } from "@/lib/review";
import prisma from "@/lib/prisma";
export async function POST(req: Request) {
  if (!(await allow(req, "staff"))) return denied();
  const { redemptionCode, restaurantId,member } = await req.json();
  const reject = () =>
    Response.json(
      { error: "Invalid, expired or used code, or insufficient balance." },
      { status: 400 },
    );
  if (typeof member!=="string"||typeof redemptionCode !== "string") return reject();
  try {
    const r = await prisma.$transaction(async (tx) => {
      const pass = await tx.redemption.findFirst({
        where: {
          redemptionCode,membershipId:member,
          status: "PENDING",
          membership: { restaurantId },
          reward: { restaurantId, isActive: true },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: { reward: true, membership: { include: { user: true } } },
      });
      if (!pass) throw Error("unavailable");
      const cost = pass.cost ?? pass.reward.pointsCost;
      const lock = await tx.redemption.updateMany({
        where: { id: pass.id, status: "PENDING" },
        data: { status: "COMPLETED", completedAt: new Date(),fulfilledCost:pass.reward.unitCost },
      });
      if (!lock.count) throw Error("used");
      const debit = await tx.membership.updateMany({
        where: { id: pass.membershipId, pointsBalance: { gte: cost } },
        data: { pointsBalance: { decrement: cost } },
      });
      if (!debit.count) throw Error("balance");
      await tx.transaction.create({
        data: {
          membershipId: pass.membershipId,
          reference: "reward:" + pass.id,
          type: "REDEEM",
          description:
            pass.reward.name + (cost === 0 ? " · Free reward" : ""),
          billAmount: 0,
          pointsAwarded: -cost,
        },
      });
      return {
        success: true,
        rewardName: pass.reward.name,
        customerPhone: pass.membership.user.phoneNumber,
        cost,
      };
    });
    return Response.json(r);
  } catch {
    return reject();
  }
}
