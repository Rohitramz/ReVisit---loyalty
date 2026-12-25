"use client";
import { PageHelp } from "./PageHelp";
import { useState, useEffect, useCallback } from "react";
type Item = {
  id: string;
  name: string;
  bill: number;
  date: string;
  submitted: string;
  score: number;itemRatings:string[];
  ratings: Record<string, number>;
  comment: string;
  mode: string;
  points?: number;
  likes: string[];
  issues: string[];
  details: string[];
  status: string;
  urgent: boolean;
  note: string;
  revision: number;
  replies: { text: string; date: string; offer?: string }[];
};
type Offer = { id: string; name: string };
const states = ["New", "In progress", "Resolved"];
const date = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export function Cases({ pin, onViewAll }: { pin: string; onViewAll?: () => void }) {
  const [items, set] = useState<Item[]>([]),
    [offers, setOffers] = useState<Offer[]>([]);
  const [filter, choose] = useState("All"),
    [query, search] = useState(""),
    [notice, say] = useState(""),
    [open, show] = useState(true);
  const [active, pick] = useState<Item | null>(null),
    [reply, write] = useState(""),
    [offerId, attach] = useState(""),
    [busy, wait] = useState(false);
  useEffect(()=>{const name=new URLSearchParams(location.search).get("reviews");if(name){search(name);show(true)}},[])
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/cases", {
        headers: { "x-owner-pin": pin },
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      const d = await r.json();
      set(d.items);
      setOffers(d.offers);
    } catch {
      say("Could not load reviews. Refresh to retry.");
    }
  }, [pin]);
  useEffect(() => {
    void load();
  }, [load]);
  const match = (i: Item, f: string) =>
    f === "All" || (f === "Urgent" ? i.urgent : i.status === f);
  const visible = items.filter(
    (i) =>
      match(i, filter) &&
      (i.name + " " + i.itemRatings.join(" ") + " " + (i.comment || ""))
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function save(send: boolean) {
    if (!active || busy) return;
    wait(true);
    try {
      const r = await fetch("/api/cases", {
        method: "POST",
        headers: { "x-owner-pin": pin, "Content-Type": "application/json" },
        body: JSON.stringify({
          id: active.id,
          revision: active.revision,
          note: active.note,
          status: active.status,
          urgent: active.urgent,
          reply: send ? reply : "",
          offerId: send ? offerId : "",
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      say(
        send
          ? "Reply delivered to " + active.name + "’s inbox."
          : "Review updated.",
      );
      pick(null);
      await load();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (onViewAll) return (
    <section className="rv-tool">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">Latest dish ratings <PageHelp section="latest-dishes"/></h3>
        <button className="rv-link" onClick={onViewAll}>All feedback →</button>
      </div>
      <div className="grid gap-3 md:grid-cols-3 mt-3">
        {items.slice(0,3).map(item => (
          <div key={item.id} className="rounded-2xl p-4 bg-violet-50/60">
            <strong>{item.name} · {item.score}/5</strong>
            <p className="text-sm text-violet-800 my-2">{item.itemRatings.join(" · ")}</p>
            <p className="line-clamp-2">{item.comment}</p>
          </div>
        ))}
      </div>
      {notice && <p>{notice}</p>}
    </section>
  );
  return (
    <section className="rv-tool">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-black text-lg">Feedback inbox <PageHelp section="feedback-inbox"/></h3>
          <p>
            {items.filter((i) => i.status !== "Resolved").length} open ·{" "}
            {items.filter((i) => i.urgent).length} urgent · All visits
          </p>
        </div>
        <div>
          <button
            onClick={() => {
              say("");
              void load();
            }}
          >
            Refresh
          </button>
          <button
            className="primary"
            onClick={() => {
              show(!open);
              if (!open) void load();
            }}
          >
            {open ? "Hide inbox" : "Manage feedback"}
          </button>
        </div>
      </div>
      {notice && (
        <p role="status" className="font-semibold">
          {notice}
        </p>
      )}
      {open && (
        <>
          <div>
            {["All", "Urgent", ...states].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                className={filter === f ? "primary" : ""}
                onClick={() => choose(f)}
              >
                {f} ({items.filter((i) => match(i, f)).length})
              </button>
            ))}
          </div>
          <input
            aria-label="Search reviews"
            value={query}
            placeholder="Customer, dish or comment"
            onChange={(e) => search(e.target.value)}
          />
          <div className="max-h-80 overflow-y-auto">
            {visible.map((i) => (
              <div
                key={i.id}
                className="border-t border-gray-100 py-3 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <b>
                    {i.name} · {i.score}/5
                  </b>{" "}
                  <span
                    className={
                      i.urgent ? "text-red-700 font-bold" : "text-gray-600"
                    }
                  >
                    {i.urgent ? "Urgent · " : ""}
                    {i.status}
                  </span>
                  <p>
                    {date(i.submitted)} · ₹{i.bill} · {i.mode.toLowerCase()} ·{" "}
                    {i.replies.length} replies
                  </p>
                  <p className="text-xs text-violet-700">{i.itemRatings.join(" · ")}</p>{i.comment && <p className="line-clamp-2">{i.comment}</p>}
                </div>
                <button
                  aria-label={"Review " + i.name}
                  onClick={() => {
                    pick(i);
                    say("");
                    write("");
                    attach("");
                  }}
                >
                  Review
                </button>
              </div>
            ))}
            {!visible.length && <p>No reviews match this filter.</p>}
          </div>
        </>
      )}
      {active && (
        <div className="fixed inset-0 z-[1200] bg-slate-950/40 flex items-center justify-center p-3">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Manage review"
            className="bg-white w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl p-5"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold">
                {active.name} · {active.score}/5 <PageHelp section="review-detail"/>
              </h3>
              <button
                disabled={busy}
                onClick={() => {
                  pick(null);
                  say("");
                }}
              >
                Close ×
              </button>
            </div>
            <p>
              ₹{active.bill} visit · {date(active.date)}{" "}
              {active.points != null ? " · +" + active.points + " points" : ""}
            </p>
            <p className="capitalize">
              {Object.entries(active.ratings)
                .map(([k, v]) => k + " " + v + "/5")
                .join(" · ")}
            </p>
            {active.comment && (
              <p className="rounded-xl bg-gray-50 p-3">{active.comment}</p>
            )}
            {active.likes.length > 0 && (
              <p>Favourites · {active.likes.join(", ")}</p>
            )}
            {active.itemRatings.map(i=><p className="font-semibold" key={i}>{i}</p>)}{active.issues.length > 0 && (
              <p>Flagged dishes · {active.issues.join(", ")}</p>
            )}
            {active.details.length > 0 && (
              <p>{active.details.join(" · ").replaceAll("_", " ")}</p>
            )}
            <label>
              Status
              <select
                value={active.status}
                onChange={(e) =>
                  pick({
                    ...active,
                    status: e.target.value,
                    urgent:
                      e.target.value === "Resolved" ? false : active.urgent,
                  })
                }
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button
              aria-pressed={active.urgent}
              disabled={active.status === "Resolved"}
              onClick={() => pick({ ...active, urgent: !active.urgent })}
            >
              {active.urgent ? "Urgent · remove flag" : "Mark urgent"}
            </button>
            <label className="block mt-2">
              Private staff note
              <textarea
                rows={2}
                maxLength={600}
                value={active.note}
                onChange={(e) => pick({ ...active, note: e.target.value })}
              />
            </label>
            {active.replies.map((x, i) => (
              <p className="bg-green-50 p-2 rounded-lg" key={i}>
                Sent {date(x.date)} · {x.text} {x.offer}
              </p>
            ))}
            <label>
              Reply to {active.name}
              <textarea
                rows={3}
                maxLength={600}
                value={reply}
                onChange={(e) => write(e.target.value)}
                placeholder="Write a message for the customer’s inbox"
              />
            </label>
            <label>
              Optional voucher
              <select value={offerId} onChange={(e) => attach(e.target.value)}>
                <option value="">No voucher</option>
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            {notice && <p role="alert">{notice}</p>}
            <button
              disabled={busy || !!reply.trim() || !!offerId}
              onClick={() => save(false)}
            >
              Save changes
            </button>
            <button
              disabled={busy || !reply.trim()}
              className="primary"
              onClick={() => save(true)}
            >
              Send reply and save
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
