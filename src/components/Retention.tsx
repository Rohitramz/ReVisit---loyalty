"use client";
import { PageHelp } from "./PageHelp";
import { useState, useEffect, useCallback } from "react";
import type { report } from "@/lib/retention";
import { Outreach } from "./Outreach";
import { earn } from "@/lib/earn";
import { getCurrentTier } from "@/lib/tiers";
type Data = Awaited<ReturnType<typeof report>>;
type Post = (v: Record<string, unknown>) => Promise<void>;
const rs = (v: number) =>
  "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const pct = (v: number, n: number) =>
  n ? ((100 * v) / n).toFixed(1) + "%" : "-";
const stamp = (v: number) =>
  new Date(v).toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function Stats({ rows }: { rows: [string, number | string][] }) {
  return (
    <dl className="rv-stats">
      {rows.map(([l, v]) => (
        <div key={l}>
          <dt>{l}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Retention({
  pin,
  mode,
  cafe,
  member,
}: {
  pin: string;
  mode: "profile" | "menu" | "messages" | "economics";
  cafe: string;
  member?: string;
}) {
  const [d, set] = useState<Data | null>(null),
    [days, range] = useState(7),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [tab, choose] = useState("Compose");
  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/retention?days=" + days, {
        headers: { "x-owner-pin": pin },
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      say("Could not refresh. Reopen the owner dashboard.");
    }
  }, [pin, days]);
  useEffect(() => {
    void refresh();
    window.addEventListener("rv-sent", refresh);
    return () => window.removeEventListener("rv-sent", refresh);
  }, [refresh]);
  async function post(v: Record<string, unknown>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const r = await fetch("/api/retention", {
        method: "POST",
        headers: { "x-owner-pin": pin, "content-type": "application/json" },
        body: JSON.stringify(v),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      say(
        j.sent == null
          ? "Changes saved."
          : j.sent + " delivered. Repeat runs skip the same trigger.",
      );
      await refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (!d)
    return <div className="rv-tool">{msg || "Loading café activity…"}</div>;
  const person = d.people.find((x) => x.id === member);
  return (
    <div className="rv-tool rv-grow">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="font-black text-xl">
          {
            {
              messages: "Messaging",
              profile: "Guest activity",
              economics: "Programme economics",
              menu: "Dish audiences",
            }[mode]
          }
          <PageHelp section={mode === "messages"
            ? "messaging"
            : mode === "profile"
              ? "retention-guest"
              : mode === "economics" ? "loyalty-economics" : "dish-audiences"} />
        </h3>
        <button
          onClick={() => {
            say("");
            void refresh();
          }}
        >
          Refresh
        </button>
      </div>
      {mode === "messages" && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {["Compose", "Automations", "Performance"].map((t) => (
            <button
              key={t}
              className={tab === t ? "primary" : ""}
              onClick={() => {
                say("");
                choose(t);
                void refresh();
              }}
            >
              {t}
            </button>
          ))}
          <PageHelp section={tab === "Compose" ? "campaign-compose"
            : tab === "Automations" ? "campaign-automations" : "campaign-performance"} />
        </div>
      )}
      {msg && (
        <p role="status" className="bg-violet-50 rounded-xl p-3 font-semibold">
          {msg}
        </p>
      )}
      {mode === "messages" && tab === "Compose" && (
        <Outreach people={d.people} offers={d.offers} />
      )}
      {mode === "messages" && tab === "Automations" && (
        <>
          <p>
            Save a rule to preview matches. Enable it for automatic delivery.
            Run now also includes existing matches. Time checks run when a
            visitor enters or switches roles.
          </p>
          <fieldset disabled={busy}>
            {d.journeys.map((j) => (
              <Rule key={j.kind} j={j} offers={d.offers} post={post} />
            ))}
          </fieldset>
        </>
      )}
      {mode === "messages" && tab === "Performance" && (
        <>
          <label>
            Observation window
            <select value={days} onChange={(e) => range(+e.target.value)}>
              {[7, 14, 30].map((v) => (
                <option key={v} value={v}>
                  {v} days from delivery
                </option>
              ))}
            </select>
          </label>
          <Results d={d} />
        </>
      )}
      {mode === "economics" && (
        <fieldset disabled={busy}>
          <Economics
            key={d.economics.rewards.map((r) => r.id).join()}
            e={d.economics}
            post={post}
          />
        </fieldset>
      )}
      {mode === "menu" && <Menu d={d} cafe={cafe} />}
      {person && <Profile p={person} d={d} cafe={cafe} />}
    </div>
  );
}
function Rule({
  j,
  offers,
  post,
}: {
  j: Data["journeys"][number];
  offers: Data["offers"];
  post: Post;
}) {
  const [r, edit] = useState(j);
  const dirty =
    r.enabled !== j.enabled ||
    r.body !== j.body ||
    r.threshold !== j.threshold ||
    r.offerId !== j.offerId;
  return (
    <details className="rv-row">
      <summary>
        {j.title} · {j.enabled ? "On" : "Off"} · {j.eligible.length} eligible ·{" "}
        {j.sent} sent
      </summary>
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        <label>
          {j.unit}
          <input
            type="number"
            min={1}
            max={j.max}
            disabled={j.max === 1}
            value={r.threshold || ""}
            onChange={(e) => edit({ ...r, threshold: +e.target.value })}
          />
        </label>
        {j.kind !== "expiry" && (
          <label>
            Attach voucher
            <select
              value={r.offerId || ""}
              onChange={(e) => edit({ ...r, offerId: e.target.value || null })}
            >
              <option value="">Message only</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label>
        Inbox message
        <textarea
          rows={2}
          maxLength={600}
          value={r.body}
          onChange={(e) => edit({ ...r, body: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-2 font-bold">
        <input
          style={{ width: 18, height: 18, margin: 0 }}
          type="checkbox"
          checked={r.enabled}
          onChange={(e) => edit({ ...r, enabled: e.target.checked })}
        />
        Enable automation
      </label>
      <p>
        {dirty
          ? "Save to update the preview."
          : j.eligible.length
            ? "Ready for " + j.eligible.join(", ")
            : "No new eligible members."}
      </p>
      <button
        className="primary"
        disabled={!dirty}
        onClick={() =>
          post({
            action: "save",
            kind: r.kind,
            threshold: r.threshold,
            offerId: r.offerId,
            enabled: r.enabled,
            body: r.body,
          })
        }
      >
        Save rule
      </button>
      <button
        disabled={dirty || !j.enabled || !j.eligible.length}
        onClick={() => post({ action: "run", kind: j.kind })}
      >
        Run now · {j.eligible.length}
      </button>
      {j.sent > 0 && (
        <details>
          <summary>Delivery log</summary>
          {j.log.map((l, i) => (
            <p key={i}>
              {stamp(l.time)} · {l.name} · {l.opened ? "Opened" : "Delivered"}
            </p>
          ))}
        </details>
      )}
    </details>
  );
}
function Results({ d }: { d: Data }) {
  const [margin, set] = useState(60),
    [cost, spend] = useState(0);
  return (
    <>
      <p>
        Returns count distinct recipients with a later staff-recorded bill.
        Voucher bills are tracked separately. A visit can appear in multiple
        campaigns.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label>
          Assumed gross margin (%)
          <input
            type="number"
            min={0}
            max={100}
            value={margin}
            onChange={(e) => set(Math.min(100, Math.max(0, +e.target.value)))}
          />
        </label>
        <label>
          Assumed other cost per send (₹)
          <input
            type="number"
            min={0}
            value={cost}
            onChange={(e) => spend(Math.max(0, +e.target.value))}
          />
        </label>
      </div>
      {d.results.length === 0 && <p>Send a campaign to see results here.</p>}
      {d.results.map((x) => {
        const outlay = x.discount + cost;
        return (
          <article key={x.id} className="rv-row">
            <h4 className="font-bold text-lg">{x.title}</h4>
            <small>
              {stamp(x.start)} · {x.complete ? "Window closed" : "In progress"}
            </small>
            <Stats
              rows={[
                ["Delivered", x.sent],
                ["Opened", x.opened + " · " + pct(x.opened, x.sent)],
                ["Claimed", x.claimed],
                ["Redeemed", x.redeemed + " · " + pct(x.redeemed, x.sent)],
                ["Returned", x.returned + " · " + pct(x.returned, x.sent)],
                [
                  "Comparison returns",
                  x.control
                    ? x.controlReturned +
                      "/" +
                      x.control +
                      " · " +
                      pct(x.controlReturned, x.control)
                    : "No group",
                ],
                ["Voucher bills", rs(x.gross)],
                ["Discounts", rs(x.discount)],
                ["After discounts", rs(x.gross - x.discount)],
                [
                  "Modelled return",
                  outlay && x.gross && !x.missing
                    ? pct((x.gross * margin) / 100 - outlay, outlay)
                    : "-",
                ],
              ]}
            />
            {!!x.missing && (
              <p>
                {x.missing} redemption(s) with missing cost or bill data
                excluded.
              </p>
            )}
          </article>
        );
      })}
      <p>
        Modelled return assumes all priced voucher bills were incremental. It
        divides estimated gross profit less discounts and other cost by total
        outlay. It cannot establish actual lift. Small groups are illustrative.
      </p>
    </>
  );
}
function Economics({ e, post }: { e: Data["economics"]; post: Post }) {
  const [rate, set] = useState(e.rate),
    [share, adjust] = useState(50);
  const priced = e.rewards.filter(
    (x) => x.isActive && x.unitCost != null && x.pointsCost > 0,
  );
  const [id, pick] = useState("");
  const reward = priced.find((x) => x.id === id) || priced[0];
  const replay = (amount: number) =>
    e.bills.reduce(
      (sum, bills) =>
        sum +
        bills.reduce(
          (balance, bill) =>
            balance +
            earn(
              bill,
              { pointsPerCurrencyUnit: amount, currencyUnit: e.unit },
              getCurrentTier(balance, e.tiers).multiplier,
            ).points,
          0,
        ),
      0,
    );
  const current = replay(e.rate),
    projected = replay(rate);
  const exposure = (points: number) =>
    reward
      ? rs(((points * share) / 100 / reward.pointsCost) * reward.unitCost!)
      : "Set a unit cost";
  return (
    <>
      <Stats
        rows={[
          ["Points issued", e.issued],
          ["Points spent", e.redeemed],
          ["Outstanding", e.balance],
          ["Spent / issued", pct(e.redeemed, e.issued)],
          ["Rewards fulfilled", e.count],
          ["Fulfilment cost", rs(e.cost)],
          ["Discounts", rs(e.discount)],
          ["Known incentive cost", rs(e.discount + e.cost)],
        ]}
      />
      <p>
        Costs are captured at redemption. {e.missing} unpriced redemptions
        excluded. Free milestones count toward fulfilment costs.
      </p>
      <details className="rv-row">
        <summary>Reward prices and costs</summary>
        {e.rewards.map((r) => (
          <form
            className="rv-prices"
            key={r.id}
            onSubmit={(event) => {
              event.preventDefault();
              const f = new FormData(event.currentTarget);
              const num = (k: string) => (f.get(k) ? Number(f.get(k)) : null);
              void post({
                action: "cost",
                id: r.id,
                retail: num("price"),
                unitCost: num("cost"),
              });
            }}
          >
            <b>
              {r.name} · {r.pointsCost} pts
            </b>
            <label>
              Selling price (₹)
              <input
                name="price"
                type="number"
                min="0"
                step=".01"
                defaultValue={r.retail ?? ""}
              />
            </label>
            <label>
              Unit cost (₹)
              <input
                name="cost"
                type="number"
                min="0"
                step=".01"
                defaultValue={r.unitCost ?? ""}
              />
            </label>
            <button>Save costs</button>
          </form>
        ))}
      </details>
      <details className="rv-row">
        <summary>Replay past bills</summary>
        <p>
          Assume members start at zero and earn through bills only, using
          current tiers. No changes are saved.
        </p>
        <label>
          Proposed points per ₹{e.unit}
          <input
            type="number"
            min={1}
            max={10000}
            value={rate || ""}
            onChange={(x) =>
              set(Math.min(10000, Math.max(0, Math.floor(+x.target.value))))
            }
          />
        </label>
        <label>
          Assumed redemption share · {share}%
          <input
            type="range"
            min={0}
            max={100}
            value={share}
            onChange={(x) => adjust(+x.target.value)}
          />
        </label>
        <label>
          Use this reward’s cost per point
          <select
            value={reward?.id || ""}
            onChange={(x) => pick(x.target.value)}
          >
            <option value="" disabled>
              Choose a priced reward
            </option>
            {priced.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <Stats
          rows={[
            ["Current rate replay", current],
            ["Proposed replay", rate ? projected : "-"],
            [
              "Estimated cost change",
              rate ? exposure(projected - current) : "-",
            ],
            ["Existing balance exposure", exposure(e.balance)],
          ]}
        />
      </details>
    </>
  );
}
function Menu({ d, cafe }: { d: Data; cafe: string }) {
  const [id, pick] = useState(""),
    [side, change] = useState<"likes" | "issues">("likes"),
    [tier, setTier] = useState(""),
    [seg, setSeg] = useState(""),
    [days, range] = useState(0),
    [compose, start] = useState(false);
  const dish = d.dishes.find((x) => x.id === id) || d.dishes[0];
  if (!dish) return <p>Add menu items to explore dish preferences.</p>;
  const people = d.people.filter(
    (p) =>
      dish[side].includes(p.id) &&
      (!tier || tier === p.tier) &&
      (!seg || seg === p.segment) &&
      (p.since ?? 0) >= days,
  );
  return (
    <details className="rv-row">
      <summary>Reach guests by favourite or flagged dish</summary>
      <p>
        Based on feedback, not purchase records. Counts are unique guests.
        Scores come from ratings of purchased items. Each order counts once per item.
      </p>
      <div className="rv-table">
        {d.dishes.map((x) => (
          <button
            className={dish === x ? "primary" : ""}
            key={x.id}
            onClick={() => {
              pick(x.id);
              start(false);
              change(x.likes.length ? "likes" : "issues");
            }}
          >
            <span>
              {x.name} · {x.score ? x.score.toFixed(1) + "/5" : "No ratings"}
            </span>
            <span>
              {x.likes.length} favourites · {x.issues.length} flagged
            </span>
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-x-4 mt-3">
        <label>
          Audience
          <select
            value={side}
            onChange={(x) => {
              start(false);
              change(x.target.value === "likes" ? "likes" : "issues");
            }}
          >
            <option value="likes">Favourites</option>
            <option value="issues">Flagged</option>
          </select>
        </label>
        <label>
          Last visit
          <select
            value={days}
            onChange={(x) => {
              start(false);
              range(+x.target.value);
            }}
          >
            {[0, 7, 14, 30].map((n) => (
              <option key={n} value={n}>
                {n ? n + "+ days ago" : "Any time"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tier
          <select
            value={tier}
            onChange={(x) => {
              start(false);
              setTier(x.target.value);
            }}
          >
            <option value="">All tiers</option>
            {[...new Set(d.people.map((p) => p.tier))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Segment
          <select
            value={seg}
            onChange={(x) => {
              start(false);
              setSeg(x.target.value);
            }}
          >
            <option value="">All segments</option>
            {[...new Set(d.people.map((p) => p.segment))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <p>
        {dish.bought} units purchased · {dish.rated} reviews · {dish.stars.map((n,i)=>(5-i)+"★ "+n).join(" / ")}<br/>Issues · {[...new Set(dish.reasons)].map(k=>k+" ("+dish.reasons.filter(x=>x===k).length+")").join(", ")||"None"}<br/>{people.length} guests · {people.filter((p) => p.active).length} with
        active vouchers
      </p>
      {people.map((p) => (
        <a
          className="rv-link inline-block"
          key={p.id}
          href={"/dashboard/" + cafe + "/customers/" + p.id}
        >
          {p.name} ↗
        </a>
      ))}
      <div>
        <button
          className="primary"
          disabled={!people.length}
          onClick={() => start(!compose)}
        >
          {compose ? "Close composer" : "Create dish campaign"}
        </button>
      </div>
      {compose && <Outreach one people={people} offers={d.offers} />}
    </details>
  );
}
function Profile({
  p,
  d,
  cafe,
}: {
  p: Data["people"][number];
  d: Data;
  cafe: string;
}) {
  const late = p.usual != null && p.since != null && p.since > p.usual;
  return (
    <>
      <Stats
        rows={[
          ["Recorded spend", rs(p.spend)],
          ["Visits", p.visits],
          ["Average bill", p.visits ? rs(p.spend / p.visits) : "-"],
          [
            "Median gap",
            p.usual == null ? "Need 3 visits" : p.usual.toFixed(1) + " days",
          ],
          ["Days since visit", p.since ?? "-"],
          ["Top favourite", p.fav || "-"],
          ["Satisfaction", p.avg ? p.avg.toFixed(1) + "/5" : "-"],
          ["Campaigns redeemed", pct(p.used, p.sent)],
          ["Open reviews", p.open],
        ]}
      />
      {late && (
        <p className="text-amber-800">
          This guest is beyond their usual visit interval.
        </p>
      )}
      {p.open > 0 && (
        <a
          className="rv-link"
          href={"/dashboard/" + cafe + "?reviews=" + encodeURIComponent(p.name)}
        >
          Review feedback →
        </a>
      )}
      <details className="rv-row" open>
        <summary>Activity timeline</summary>
        <div className="max-h-72 overflow-auto">
          {p.timeline.map((t, i) => (
            <div
              className="py-3 flex gap-3 justify-between border-b border-slate-100"
              key={i}
            >
              <span>
                {stamp(t.at)} · {t.label}
              </span>
              <b>{t.detail}</b>
            </div>
          ))}
        </div>
      </details>
      <Outreach one people={[p]} offers={d.offers} />
    </>
  );
}
