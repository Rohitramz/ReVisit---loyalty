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
await api("dashboard/" + restaurantId + "?pin=" + dashboardPin);
const a = await api("staff/award", {
  restaurantId,
  ...order(),
  billAmount: 500,
});
pin = dashboardPin;
assert.equal((await api("cases")).items.length, 19);
const settings = "dashboard/" + restaurantId + "/feedback-settings?pin=" + pin;
await api(
  settings,
  { normalFeedbackBonusPoints: 17, enhancedFeedbackBonusPoints: 24 },
  200,
  "PATCH",
);
const hist =
  "customer/history?userId=" + userId + "&restaurantId=" + restaurantId;
const history = (await api(hist)).history;
const transactionId = history[0].id;
const rating = {
  items: rateItems(history[0]),
  ...base,
  ratings: { food: 3, service: 1, value: 4, ambience: 4 },
  comment: "Slow service",
};
await api("customer/feedback", rating, 400);
const before = (await wallet()).membership.pointsBalance;
const pair = await Promise.all(
  [1, 2].map(() => api("customer/feedback", { ...rating, transactionId }, 0)),
);
assert.deepEqual(pair.sort(), [200, 409]);
assert.equal((await wallet()).membership.pointsBalance, before + 17);
const item = (await api("cases")).items.find((i) => i.id === transactionId);
assert.equal(item.comment, rating.comment);
const edit = {
  id: item.id,
  status: "In progress",
  note: "Private note",
  urgent: true,
  revision: 0,
  reply: "",
};
await api("cases", edit);
assert.equal((await api("cases")).items[0].urgent, true);
const reply = {
  ...edit,
  reply: "Sorry for the wait",
  offerId: w.offers[0].id,
  status: "Resolved",
  revision: 1,
};
await api("cases", reply);
await api("cases", reply, 409);
const done = (await api("cases")).items.find((i) => i.id === transactionId);
assert.equal(done.status, "Resolved");
assert.equal(done.urgent, false);
const inbox = await api("customer/inbox?userId=" + userId);
assert.equal(
  inbox.messages.filter((x) => x.body?.includes(reply.reply)).length,
  1,
);
assert.ok(
  !JSON.stringify([inbox, await api(hist), await wallet()]).includes(edit.note),
);
assert.ok(
  !JSON.stringify(
    await api("customer/inbox?userId=" + memberships[1].user.id),
  ).includes(reply.reply),
);
await api("cases", { ...edit, revision: 2 });
const second = await api("customer/feedback", {
  ...rating,
  transactionId: history[1].id,
  items: rateItems(history[1]),
  feedbackMode: "ENHANCED",
  issueDishIds: [w.menuItems[0].id],
});
assert.equal(second.pointsAwarded, 24);
await api("review", { action: "reset" });
console.log("FEEDBACK PASS");
