import assert from "node:assert/strict";
let cookie = "",
  pin = "";
async function api(path, data, status = 200, method = data ? "POST" : "GET") {
  const r = await fetch("http://127.0.0.1:3033/api/" + path, {
    headers: {
      cookie,
      "content-type": "application/json",
      "x-revisit": "review",
      "x-owner-pin": pin,
    },
    method,
    body: JSON.stringify(data),
  });
  if (r.headers.get("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  const str = await r.text();
  console.log(path.split("?")[0], r.status);
  if (status === 0) return r.status;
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
await api("retention", undefined, 403);
pin = dashboardPin;
const report = () => api("retention?days=14");
const first = await report();
assert.equal(first.journeys.length, 6);
assert.equal(
  first.dishes.find((x) => x.name === "Grilled sandwich").issues.length,
  4,
);
assert.equal(first.people.find((x) => x.id === m.id).usual, 3);
const offerId = w.offers.find((x) => x.name.includes("20%")).id;
const rule = (kind, threshold, offerId = null) =>
  api("retention", {
    action: "save",
    kind,
    threshold,
    body: "Hello {name}",
    enabled: true,
    offerId,
  });
const run = (kind) => api("retention", { action: "run", kind });
await rule("away", 30);
const n = first.journeys.find((x) => x.kind === "away").eligible.length;
assert.ok(n > 0);
const parallel = await Promise.all([run("away"), run("away")]);
assert.equal(
  parallel.reduce((a, b) => a + b.sent, 0),
  n,
);
assert.equal((await run("away")).sent, 0);
await rule("goal", 80);
assert.ok((await run("goal")).sent > 0);
await rule("thanks", 5, offerId);
await rule("recover", 2);
await rule("welcome", 1);
await rule("expiry", 2);
const campaign = {
  id: crypto.randomUUID(),
  title: "Test group",
  body: "Test",
  audience: memberships.map((x) => x.id),
  send: true,
  holdout: 20,
};
assert.equal((await api("campaigns", campaign)).delivered, 16);
const sale = await api("staff/award", {
  restaurantId,
  ...order(),
  billAmount: 500,
});
const messages = (await api("customer/inbox?userId=" + userId)).messages;
const offer = messages.find((x) => x.title === "Loyalty milestone");
assert.ok(offer);
const { code } = await api("customer/offers/claim", {
  ...base,
  offerId,
  campaignId: offer.campaignId,
});
assert.equal((await run("expiry")).sent, 1);
await api("staff/award", { ...order(), code });
const r = w.rewards.find((r) => r.name === "Filter coffee");
const cost = (x) =>
  api("retention", { action: "cost", id: r.id, unitCost: x, retail: 120 });
await cost(34);
await api("staff/redeem", {
  restaurantId,
  member: m.id,
  redemptionCode: await milestone(),
});
await cost(44);
const visit = (
  await api(
    "customer/history?userId=" + userId + "&restaurantId=" + restaurantId,
  )
).history[0];
await api("customer/feedback", {
  ...base,
  transactionId: visit.id,
  items: rateItems(visit),
  ratings: { food: 1, service: 1, ambience: 1, value: 1 },
});
assert.equal(
  (await api("cases")).items.find((x) => x.id === visit.id).urgent,
  true,
);
const fresh = await api("review", { action: "add", name: "New guest" });
const guest = (await api("review")).memberships.find(
  (x) => x.user.id === fresh.userId,
);
await api("staff/award", {
  restaurantId,
  ...order(guest.id),
  billAmount: 100,
});
assert.ok(
  (await api("customer/inbox?userId=" + fresh.userId)).messages.some(
    (x) => x.title === "First visit",
  ),
);
const out = await report();
const result = out.results.find((x) => x.id === campaign.id);
assert.equal(result.control, 4);
assert.equal(result.returned + result.controlReturned, 1);
assert.equal(out.economics.discount, 100);
assert.equal(out.economics.cost, 34);
assert.equal(out.results.find((x) => x.id === offer.campaignId).discount, 100);
assert.ok(out.journeys.every((j) => j.sent > 0));
pin = (await api("review", { action: "reset" })).dashboardPin;
const reset = await report();
assert.equal(reset.results.length, 1);
assert.ok(reset.results[0].complete);
assert.ok(reset.results[0].title.startsWith("Sample"));
assert.equal((await api("retention?days=30")).results[0].complete, false);
console.log("Retention passed");
