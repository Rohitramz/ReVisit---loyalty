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
const jar = {};
async function request(path, data, status = 200) {
  cookie = Object.entries(jar)
    .map(([k, v]) => k + "=" + v)
    .join("; ");
  const res = await api(path, data, status);
  if (!cookie.includes("; ") && cookie.includes("=")) {
    const [k, v] = cookie.split("=");
    jar[k] = v;
  }
  return res;
}
const session = await request("review", { action: "start" });
const userId = session.memberships[0].user.id;
const read = () => request("club?user=" + userId);
const { cards } = await read();
assert.equal(cards.length, 3);
const [a, b] = cards;
pin = session.dashboardPin;
assert.equal(a.stamps, 4);
const coffee = a.menu.find((x) => x.name === "Cappuccino");
const sandwich = a.menu.find((x) => x.name === "Grilled sandwich");
const sale = {
  member: a.member,
  restaurantId: a.id,
  key: crypto.randomUUID(),
  items: [
    { id: coffee.id, qty: 2 },
    { id: sandwich.id, qty: 1 },
  ],
};
await request("staff/award", { ...sale, items: [] }, 400);
await request(
  "staff/award",
  { ...sale, items: [{ id: b.menu[0].id, qty: 1 }] },
  400,
);
const pair = await Promise.all([
  api("staff/award", sale),
  api("staff/award", sale),
]);
assert.equal(pair[0].id, pair[1].id);
assert.equal(pair[0].receipt.gross, 520);
const [after, other] = (await read()).cards;
assert.equal(after.stamps, 1);
assert.equal(after.points, 212);
assert.equal(other.points, b.points);
assert.equal(after.tickets.filter((x) => x.source === "STAMP").length, 1);
const review = {
  userId,
  restaurantId: a.id,
  transactionId: pair[0].id,
  ratings: { food: 4, service: 4, ambience: 4, value: 4 },
  items: [
    { id: coffee.id, score: 5, issue: "", favorite: true },
    { id: sandwich.id, score: 2, issue: "Taste", favorite: false },
  ],
};
await request(
  "customer/feedback",
  {
    ...review,
    items: [
      review.items[0],
      { ...review.items[1], id: a.menu.find((x) => x.name === "Dosa").id },
    ],
  },
  400,
);
await request("customer/feedback", review);
await request("customer/feedback", review, 409);
const cases = await request("cases");
assert.ok(
  cases.items
    .find((x) => x.id === review.transactionId)
    .itemRatings.includes("Grilled sandwich · 2/5 · Taste"),
);
await request("review", { action: "switch", name: b.id });
assert.equal((await read()).current, b.id);
await request("staff/award", sale, 403);
const dish = b.menu.find((l) => b.rule.items.includes(l.id));
const bob = await request("staff/award", {
  member: b.member,
  restaurantId: b.id,
  key: crypto.randomUUID(),
  items: [{ id: dish.id, qty: 4 }],
});
assert.equal(bob.receipt.stamps, 1);
const reset = await request("review", { action: "reset" });
assert.equal(reset.cafes.length, 3);
await request("club?user=" + userId, undefined, 403);
console.log("CARDS PASS");
