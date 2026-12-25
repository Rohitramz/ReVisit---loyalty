import { menus, brands } from "@/lib/club";
import { automatic } from "@/lib/journeys";
import { NextResponse } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { cookieName, digest, workspace } from "@/lib/review";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const duration = 86400;
const names = [
  "Asha",
  "Kabir",
  "Meera",
  "Arjun",
  "Diya",
  "Ravi",
  "Isha",
  "Vikram",
  "Nila",
  "Rohan",
  "Tara",
  "Neel",
  "Dev",
  "Maya",
  "Anil",
  "Priya",
  "Anya",
  "Arya",
  "Akash",
  "Sam",
];
async function clearCafe(id: string) {
  await prisma.$transaction(async (t) => {
    const members = await t.membership.findMany({
      where: { restaurantId: id },
      select: { userId: true },
    });
    const byMember = { membership: { restaurantId: id } };
    await t.message.deleteMany({ where: { restaurantId: id } });
    await t.campaign.deleteMany({ where: { restaurantId: id } });
    await t.transaction.deleteMany({ where: byMember });
    await t.redemption.deleteMany({ where: byMember });
    await t.offerRedemption.deleteMany({ where: { restaurantId: id } });
    await t.membership.deleteMany({ where: { restaurantId: id } });
    await t.user.deleteMany({
      where: {
        id: { in: members.map((m) => m.userId) },
        memberships: { none: {} },
      },
    });
    await t.offer.deleteMany({ where: { restaurantId: id } });
    await t.reward.deleteMany({ where: { restaurantId: id } });
    await t.menuItem.deleteMany({ where: { restaurantId: id } });
    await t.restaurant.deleteMany({ where: { id, reviewHash: { not: null } } });
  });
}
function sample(name: string, restaurantId: string, i: number) {
  const userId = randomBytes(14).toString("hex"),
    membershipId = randomBytes(14).toString("hex");
  const phoneNumber = "0" + String(randomInt(100000000, 1000000000));
  const n = i === 0 ? 4 : i === -1 ? 0 : 1 + ((i * 3) % 8);
  const rows: Prisma.TransactionCreateManyInput[] = Array.from(
    { length: n },
    (_, j) => {
      const billAmount = i === 0 ? 400 : 150 + (((i + 3) * 137 + j * 83) % 620);
      return {
        membershipId,
        billAmount,
        type: "EARN",
        pointsAwarded: Math.floor(billAmount / 10),
        visitNumber: j + 1,
        createdAt: new Date(
          Date.now() -
            86400000 * ((i % 5) * 10 + (n - j - 1) * (3 + (i % 4))) -
            3600000,
        ),
      };
    },
  );
  const createdAt = rows[0]?.createdAt || new Date();
  const points = rows.reduce((total, r) => total + r.pointsAwarded, 0);
  return {
    user: { id: userId, name, phoneNumber, createdAt },
    membership: {
      id: membershipId,
      userId,
      restaurantId,
      createdAt,
      pointsBalance: points,
      lifetimePointsEarned: points,
    },
    rows,
  };
}
async function view(id: string) {
  const cafe = await prisma.restaurant.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      name: true,
      demoGroup: true,
      dashboardPin: true,
      memberships: {
        select: {
          id: true,
          user: { select: { id: true, name: true, phoneNumber: true } },
        },
        orderBy: { user: { name: "asc" } },
      },
    },
  });
  return NextResponse.json(
    {
      ...cafe,
      cafes: await prisma.restaurant.findMany({
        where: { OR: [{ id }, { demoGroup: cafe.demoGroup || id }] },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      memberships: cafe.memberships.sort(
        (a, b) =>
          Number(b.user.name === "Asha") - Number(a.user.name === "Asha"),
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function GET() {
  const c = await workspace();
  return c ? view(c.id) : Response.json(null);
}
export async function POST(req: Request) {
  if (req.headers.get("x-revisit") !== "review")
    return Response.json({ error: "Invalid request" }, { status: 400 });
  const { action, name } = await req.json();
  const c = await workspace();
  if (action === "switch") {
    if (!c?.cafes.some((x) => x.id === name))
      return Response.json({ error: "Unknown card" }, { status: 403 });
    const r = await view(name);
    r.cookies.set("rv_cafe", name, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: duration,
    });
    return r;
  }
  if (action === "add") {
    if (!c || typeof name !== "string" || !name.trim() || name.length > 32)
      return Response.json(
        { error: "Choose a short alias in an active workspace." },
        { status: 400 },
      );
    if (
      (await prisma.membership.count({ where: { restaurantId: c.id } })) >= 40
    )
      return Response.json(
        { error: "Member limit reached. Reset to start again." },
        { status: 400 },
      );
    const m = sample(name.trim(), c.id, -1);
    await prisma.$transaction([
      prisma.user.create({ data: m.user }),
      prisma.membership.createMany({
        data: c.cafes.map((x) => ({
          ...m.membership,
          id: randomBytes(14).toString("hex"),
          restaurantId: x.id,
        })),
      }),
    ]);
    return Response.json({ userId: m.user.id });
  }
  if (c && action !== "reset") {
    await automatic(c.id, ["away", "expiry"]);
    return view(c.id);
  }
  const stale = await prisma.restaurant.findMany({
    where: { reviewUntil: { lt: new Date() }, reviewHash: { not: null } },
    take: 2,
    select: { id: true },
  });
  for (const r of stale) await clearCafe(r.id);
  const token = randomBytes(32).toString("hex"),
    id = randomBytes(14).toString("hex"),
    rewardId = randomBytes(14).toString("hex");
  const profiles = names.map((name, i) => sample(name, id, i));
  const menuIds = Array.from({ length: 8 }, () =>
    randomBytes(14).toString("hex"),
  );
  // Each pair describes the corresponding menu item, in menu order.
  const comments = [
    [["Crisp edges on the dosa.", "The dosa was cold in the middle."],
     ["Loved the strong filter coffee.", "The filter coffee was a little watery."],
     ["Smooth foam on the cappuccino.", "The cappuccino tasted burnt."],
     ["The toast stayed crunchy.", "The toast was too dark."],
     ["The grilled sandwich had a great crunch.", "The grilled sandwich needed more filling."],
     ["Loved the almond pieces in the cookie.", "The cookie was too hard."],
     ["The brownie had a soft centre.", "My brownie was dry."],
     ["The tea was brewed just right.", "The tea was too sweet."]],
    [["The miso soup was warming.", "The miso soup was too salty."],
     ["The matcha latte had a nice finish.", "My matcha latte was too sweet."],
     ["Loved the sharp yuzu soda.", "The yuzu soda tasted flat."],
     ["The edamame was well seasoned.", "The edamame was overcooked."],
     ["Loved the mushroom ramen broth.", "My ramen noodles were too soft."],
     ["The teriyaki rice was well balanced.", "Too much sauce on my teriyaki rice."],
     ["Crisp gyoza with a juicy filling.", "The gyoza arrived cold."],
     ["The mochi had a lovely texture.", "The mochi was still frozen."]],
    [["Great crust on the sourdough.", "My sourdough was hard to slice."],
     ["Loved the flaky butter croissant.", "The croissant was a little stale."],
     ["The pain au chocolat was still warm.", "Very little chocolate in the pastry."],
     ["The iced coffee was strong and smooth.", "Too much ice in my coffee."],
     ["The cinnamon bun was soft inside.", "The cinnamon bun needed more spice."],
     ["Lovely buttery shortbread.", "My shortbread was too crumbly."],
     ["Great balance of tart and sweet.", "The lemon tart base was soggy."],
     ["Loved the ginger in the chai.", "The chai was too milky."]],
  ];
  // One labelled example lets a 24-hour workspace display completed return windows.
  // All return counts are computed from the original visit dates.
  const sentAt = new Date(Date.now() - 26 * 86400000);
  const recipients = profiles.filter(
    (p) => +new Date(p.membership.createdAt) < +sentAt,
  );
  const control = recipients.filter((_, i) => i % 5 === 0);
  const campaignId = randomBytes(14).toString("hex");
  const title = "Afternoon coffee",
    body = "Join us for coffee this week.";
  const locations = brands.map((name, index) => {
    const rid = index ? randomBytes(14).toString("hex") : id;
    const ids = index
      ? menus[index].map(() => randomBytes(14).toString("hex"))
      : menuIds;
    const gift = index ? randomBytes(14).toString("hex") : rewardId;
    const items = menus[index].map(([name, category, price], i) => ({
      id: ids[i],
      restaurantId: rid,
      name,
      category,
      price,
    }));
    const rewards = [1, 5, 2, 4].map((item, i) => ({
      id: i ? randomBytes(14).toString("hex") : gift,
      restaurantId: rid,
      name: items[item].name,
      pointsCost: [50, 80, 100, 200][i],
      retail: items[item].price,
      unitCost: Math.round(items[item].price * 0.3),
    }));
    const rule = {
      name: ["Coffee club", "Sora bowls", "Pastry club"][index],
      target: [5, 4, 6][index],
      items: (index === 1 ? [4, 5] : index === 2 ? [1, 2, 4] : [1, 2]).map(
        (x) => ids[x],
      ),
      rewardId: gift,
      enabled: true,
      perVisit: index === 1,
    };
    const store = {
      id: rid,
      demoGroup: id,
      name,
      category: ["Coffee house", "Japanese kitchen", "Bakery"][index],
      dashboardPin: String(randomInt(1000, 10000)),
      reviewHash: index ? randomBytes(32).toString("hex") : digest(token),
      reviewUntil: new Date(Date.now() + duration * 1000),
      milestoneEvery: index ? null : 5,
      milestoneRewardId: index ? null : gift,
      stampRule: JSON.stringify(rule),
    };
    const members = profiles.map((p, i) => {
      const mid = index ? randomBytes(14).toString("hex") : p.membership.id;
      let count = 0;
      const rows: Prisma.TransactionCreateManyInput[] = index
        ? Array.from({ length: 1 + ((i + index) % 3) }, (_, j) => ({
            type: "EARN",
            billAmount: 0,
            membershipId: mid,
            pointsAwarded: 0,
            visitNumber: j + 1,
            createdAt: new Date(Date.now() - 86400000 * (10 - j * 3 + index)),
          }))
        : p.rows;
      rows.forEach((t, j) => {
        if (t.type !== "EARN") return;
        const first = i === 0 ? (index === 1 ? 4 : 1) : (i + index) % items.length;
        const list = i === 0 && !index ? [1, 0, 5] : [first, (first + 3) % items.length];
        const lines = list.map((x) => ({
          id: ids[x],
          name: items[x].name,
          price: items[x].price,
          qty: 1,
        }));
        const gross = lines.reduce((a, x) => a + x.price, 0);
        const stamps = Number(
          lines.some((x) => rule.items.includes(x.id)) &&
            count < rule.target - 1,
        );
        count += stamps;
        Object.assign(t, {
          billAmount: gross,
          pointsAwarded: Math.floor(gross / 10),
          receipt: JSON.stringify({
            lines,
            gross,
            discount: 0,
            stamps,
            bonus: 0,
            cycles: 0,
          }),
        });
        if (!i || j !== rows.length - 1) return;
        const score = [5, 4, 3, 5, 4, 2, 5][(i + index) % 7];
        const issue = score < 4;
        const points = issue ? 15 : 10;
        const submitted = new Date(new Date(t.createdAt!).getTime() + 60000);
        const favoriteDishIds = issue ? [] : [ids[first]];
        t.hasFeedback = true;
        t.favoriteDishIds = favoriteDishIds.join(",") || null;
        t.feedbackData = JSON.stringify({
          submitted, points, favoriteDishIds,
          comment: i <= 8
            ? comments[index][first][issue ? 1 : 0]
            : i <= 16
              ? comments[index][first][issue ? 1 : 0] + " I also liked the " + lines[1].name.toLowerCase() + "."
              : "I’d order the " + lines[1].name.toLowerCase() + " again. " + comments[index][first][issue ? 1 : 0],
          overallRating: score,
          ratings: { food: score, service: 4 + i % 2, ambience: 4, value: Math.min(5,score+1) },
          feedbackMode: issue ? "ENHANCED" : "NORMAL",
          issueDishIds: issue ? [ids[first]] : [],
          microIssues: issue ? {food:["Taste"]} : {},
          items: lines.map((line, k) => ({
            id: line.id, score: k ? 4 : score,
            issue: !k && issue ? "Taste" : "",
            favorite: favoriteDishIds.includes(line.id),
          })),
        });
        rows.push({membershipId:mid, type:"BONUS", pointsAwarded:points,
          billAmount:0, description:"Feedback bonus", createdAt:submitted});
      });
      const points = rows.reduce((sum, t) => sum + t.pointsAwarded, 0);
      return {
        rows,
        member: {
          ...p.membership,
          createdAt: rows[0].createdAt,
          id: mid,
          restaurantId: rid,
          pointsBalance: points,
          lifetimePointsEarned: points,
          stamps: count,
        },
      };
    });
    return { store, items, rewards, members };
  });
  await prisma.$transaction([
    prisma.restaurant.createMany({ data: locations.map((x) => x.store) }),
    prisma.reward.createMany({ data: locations.flatMap((x) => x.rewards) }),
    prisma.menuItem.createMany({ data: locations.flatMap((x) => x.items) }),
    prisma.offer.createMany({
      data: locations
        .slice(1)
        .map((x) => ({
          restaurantId: x.store.id,
          type: "FLAT_OFF",
          value: 50,
          name: "₹50 off your next order",
          rulesJson: JSON.stringify({ minBill: 200 }),
        })),
    }),
    prisma.offer.createMany({
      data: [
        {
          name: "20% off your next visit",
          restaurantId: id,
          type: "PERCENT_OFF",
          value: 20,
          rulesJson: JSON.stringify({ minBill: 400 }),
        },
        {
          name: "₹50 off",
          type: "FLAT_OFF",
          restaurantId: id,
          value: 50,
          rulesJson: JSON.stringify({ minBill: 250 }),
        },
        {
          name: "25 extra points",
          type: "BONUS_POINTS",
          restaurantId: id,
          value: 25,
        },
      ],
    }),
    prisma.user.createMany({ data: profiles.map((p) => p.user) }),
    prisma.membership.createMany({
      data: locations.flatMap((l) => l.members.map((x) => x.member)),
    }),
    prisma.transaction.createMany({
      data: locations.flatMap((l) => l.members.flatMap((x) => x.rows)),
    }),
    prisma.campaign.create({
      data: {
        id: campaignId,
        restaurantId: id,
        title,
        body,
        sentAt,
        createdAt: sentAt,
        audience: JSON.stringify(recipients.map((p) => p.membership.id)),
        control: JSON.stringify(control.map((p) => p.membership.id)),
      },
    }),
    prisma.message.createMany({
      data: recipients
        .filter((p) => !control.includes(p))
        .map((p, i) => ({
          campaignId,
          restaurantId: id,
          membershipId: p.membership.id,
          kind: "CAMPAIGN",
          title,
          body,
          createdAt: sentAt,
          status: i % 3 ? "READ" : "UNREAD",
          readAt: i % 3 ? new Date(+sentAt + 3600000) : null,
        })),
    }),
  ]);
  if (c) for (const x of c.cafes) await clearCafe(x.id);
  const res = await view(id);
  res.cookies.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(req.url).protocol === "https:",
    path: "/",
    maxAge: duration,
  });
  return res;
}
