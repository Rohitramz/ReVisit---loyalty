"use client";
import { useState, useEffect } from "react";
type Member = { id: string; name: string; segment?: string };
type Offer = { id: string; name: string; isActive: boolean };
type Item = {
  id: string;
  title: string;
  body: string;
  offerId?: string;
  audience: string[];
  sentAt?: string;
  sent: number;
  opened: number;
  claimed: number;
  redeemed: number;
  revenue: number;
};
export function Outreach({
  people,
  offers,
  one = false,
}: {
  people: Member[];
  offers: Offer[];
  one?: boolean;
}) {
  const [holdout, reserve] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [group, groupBy] = useState("All");
  const [selected, select] = useState<string[] | null>(null);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("Coffee this week?");
  const [body, setBody] = useState(
    "Hi {name}, we’d love to see you again at Banyan Coffee.",
  );
  const [offerId, attach] = useState("");
  const [notice, say] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const r = await fetch("/api/campaigns", { cache: "no-store" });
    if (r.ok) setItems(await r.json());
  }
  useEffect(() => {
    void refresh();
  }, []);
  const audience = people.filter((m) =>
    selected ? selected.includes(m.id) : group === "All" || group === m.segment,
  );
  const excluded =
    audience.length >= 5 && holdout
      ? Math.max(1, Math.round((audience.length * holdout) / 100))
      : 0;
  async function submit(send: boolean) {
    if (busy || !audience.length) return;
    setBusy(true);
    try {
      const key = id || crypto.randomUUID();
      setId(key);
      const r = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: key,
          title,
          body,
          offerId,
          audience: audience.map((m) => m.id),
          send,
          holdout,
        }),
      });
      const json = await r.json();
      if (!r.ok) throw Error(json.error);
      say(
        send
          ? "Delivered to " +
              json.delivered +
              " inboxes. Switch to a recipient and open Inbox."
          : "Draft saved under Messaging.",
      );
      if (send) {
        setId("");
        window.dispatchEvent(new Event("rv-sent"));
      }
      await refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rv-tool">
      <h3 className="font-black text-xl">Send to inbox</h3>
      {!one && (
        <label>
          Audience
          <select
            value={group}
            onChange={(e) => {
              select(null);
              groupBy(e.target.value);
            }}
          >
            {[
              "All",
              ...new Set(people.map((m) => m.segment).filter(Boolean)),
            ].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      )}
      {audience.length >= 5 && (
        <label>
          Random comparison group at send time
          <select
            value={holdout}
            onChange={(e) => reserve(Number(e.target.value))}
          >
            <option value={0}>Everyone receives this message</option>
            <option value={10}>Reserve 10%</option>
            <option value={20}>Reserve 20%</option>
          </select>
          {excluded > 0 && (
            <p>
              {excluded} will receive no message from this send. Confirm again
              when loading drafts.
            </p>
          )}
        </label>
      )}
      <details>
        <summary>Preview recipients ({audience.length})</summary>
        {audience.map((m) => (
          <p key={m.id}>
            {m.name} · {body.replaceAll("{name}", () => m.name)}
          </p>
        ))}
      </details>
      <label>
        Campaign name
        <input
          maxLength={100}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Message
        <textarea
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <label>
        Attach an active voucher
        <select value={offerId} onChange={(e) => attach(e.target.value)}>
          <option value="">Message only</option>
          {offers
            .filter((o) => o.isActive)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
        </select>
      </label>
      <button disabled={busy || !audience.length} onClick={() => submit(false)}>
        Save draft
      </button>
      <button
        disabled={busy || !audience.length}
        className="primary"
        onClick={() => submit(true)}
      >
        Send to {audience.length - excluded}
      </button>
      <p role="status">{notice}</p>
      {!one && (
        <>
          <hr />
          <h3 className="mt-4 font-bold">
            Campaign history <button onClick={refresh}>Refresh</button>
          </h3>
          {items.map((i) => (
            <div key={i.id} className="border-t py-3">
              <strong>{i.title}</strong>
              {i.sentAt ? (
                <p>
                  {i.sent} delivered · {i.opened} opened · {i.claimed} claimed ·{" "}
                  {i.redeemed} redeemed · ₹{i.revenue} in reported voucher bills
                </p>
              ) : (
                <button
                  onClick={() => {
                    reserve(0);
                    setId(i.id);
                    setTitle(i.title);
                    setBody(i.body);
                    attach(i.offerId || "");
                    select(i.audience);
                    groupBy("All");
                    say(
                      "Loaded saved recipients. Check preview before sending.",
                    );
                  }}
                >
                  Load draft ({i.audience.length})
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
