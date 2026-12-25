import assert from "node:assert/strict";
let cookie = "";
async function api(path, data, status = 200, method = data ? "POST" : "GET") {
  const r = await fetch("http://127.0.0.1:3033/api/" + path, {
    headers: {
      cookie,
      "content-type": "application/json",
      "x-revisit": "review",
    },
    method,
    body: JSON.stringify(data),
  });
  if (r.headers.get("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  const str = await r.text();
  console.log(path.split("?")[0], r.status);
  assert.equal(r.status, status, str.slice(0, 180));
  return JSON.parse(str);
}
const start = () => api("review", { action: "start" });
const { id: restaurantId, dashboardPin, memberships } = await start();
assert.equal(memberships.length, 20);
const m = memberships[0],
  userId = m.user.id,
  base = { restaurantId, userId };
const wallet = () =>
  api("customer/wallet?userId=" + userId + "&restaurantId=" + restaurantId);
const w = await wallet();
const order = (member = m.id) => ({
  member,
  restaurantId,
  key: crypto.randomUUID(),
  items: [{ id: w.menuItems.find((i) => i.name === "Toast").id, qty: 5 }],
});
const rateItems = (t) =>
  JSON.parse(t.receipt).lines.map((x) => ({
    id: x.id,
    score: 3,
    issue: "",
    favorite: false,
  }));
const milestone = async () =>
  (await api("club?user=" + userId)).cards[0].tickets.find(
    (t) => t.source === "MILESTONE",
  ).code;
assert.equal(w.membership.pointsBalance, 160);
await api("dashboard/" + restaurantId + "?pin=" + dashboardPin);
const a = await api("staff/award", {
  restaurantId,
  ...order(),
  billAmount: 500,
});
const bill = {
  restaurantId,
  member: m.id,
  redemptionCode: await milestone(),
};
const after = (await wallet()).membership.pointsBalance;
assert.equal((await api("staff/redeem", bill)).cost, 0);
await api("staff/redeem", bill, 400);
assert.equal((await wallet()).membership.pointsBalance, after);
const reward = w.rewards.find((r) => r.pointsCost === 50);
const pay = () => api("customer/redeem", { ...base, rewardId: reward.id });
const ticket = await pay();
assert.equal((await pay()).redemptionCode, ticket.redemptionCode);
assert.ok(
  (
    await api(
      "passes",
      { userId, code: ticket.redemptionCode, kind: "reward" },
      200,
      "DELETE",
    )
  ).success,
);
const paid = await pay();
await api("staff/redeem", {
  restaurantId,
  member: m.id,
  redemptionCode: paid.redemptionCode,
});
assert.equal(
  (await api("passes?user=" + userId)).entries[0].balance,
  after - 50,
);
const offerId = w.offers.find((o) => o.name.includes("20%")).id;
const draft = {
  id: crypto.randomUUID(),
  title: "Sample",
  body: "Hello {name}",
  audience: [m.id],
  offerId,
  send: false,
};
await api("campaigns", draft);
await api("campaigns", { ...draft, send: true });
await api("campaigns", { ...draft, send: true }, 400);
const msg = (await api("customer/inbox?userId=" + userId)).messages.find(
  (x) => x.campaignId === draft.id,
);
assert.match(msg.body, /Asha/);
await api("customer/inbox/read", { userId, messageId: msg.id });
const { code } = await api("customer/offers/claim", {
  ...base,
  offerId,
  campaignId: draft.id,
});
await api("staff/award", { ...order(), code });
const stats = (await api("campaigns"))[0];
console.log(stats);
assert.deepEqual(
  [stats.sent, stats.opened, stats.claimed, stats.redeemed],
  [1, 1, 1, 1],
);
const old = cookie;
cookie = "";
await start();
await api("passes?user=" + userId, undefined, 403);
cookie = old;
await api("review", { action: "add", name: "Test" });
await api("review", { action: "reset" });
await api("passes?user=" + userId, undefined, 403);
console.log("PASS");
