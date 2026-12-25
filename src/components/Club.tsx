"use client";
import { PageHelp } from "./PageHelp";
import { Opening } from "./Opening";
import { useState, useEffect, useRef, useCallback } from "react";
import type { cardData } from "@/lib/cardData";
import QR from "qrcode";
import { Coffee, Croissant, Soup, X, ArrowRightLeft } from "lucide-react";
import { brands, Rule } from "@/lib/club";
type Payload = Awaited<ReturnType<typeof cardData>>;
export type Card = Payload["cards"][number];
export type Visit = Card["activity"][number];
export async function api(
  path: string,
  body?: unknown,
  method = "POST",
  pin = "",
) {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method,
          headers: {
            "Content-Type": "application/json",
            "x-revisit": "review",
            "x-owner-pin": pin,
          },
          body: JSON.stringify(body),
        }
      : { cache: "no-store", headers: { "x-owner-pin": pin } },
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Unable to complete this action.");
  return data;
}
export async function switchCafe(id: string) {
  const d = await api("review", { action: "switch", name: id });
  sessionStorage.setItem("revisit_dash_" + d.id, d.dashboardPin);
  window.dispatchEvent(new Event("club-changed"));
}
export function useCards() {
  const [cards, set] = useState<Card[]>([]),
    [id, choose] = useState(""),
    [error, say] = useState("");
  const seq = useRef(0);
  const load = useCallback(async (uid?: string) => {
    const ticket = ++seq.current;
    try {
      const user = uid || localStorage.getItem("loyalty_user_id");
      const d: Payload = await api(
        "club?user=" + encodeURIComponent(user || ""),
      );
      if (ticket === seq.current) {
        set(d.cards);
        choose(d.current);
        say("");
      }
      return d;
    } catch (e) {
      say((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 7000);
    return () => clearInterval(t);
  }, [load]);
  return { cards, c: cards.find((x) => x.id === id), load, error, say };
}
export function Mark({ name, size = 23 }: { name: string; size?: number }) {
  const Icon = [Coffee, Soup, Croissant][brands.indexOf(name)] || Coffee;
  return <Icon size={size} strokeWidth={1.7} />;
}
export function ScanCode({ value }: { value: string }) {
  const [url, set] = useState("");
  useEffect(() => {
    QR.toDataURL(value, {
      margin: 2,
      width: 340,
      color: { dark: "#241239" },
    }).then(set);
  }, [value]);
  return url ? <img className="rv-code" alt={"QR " + value} src={url} /> : null;
}
export function Sheet({
  children,
  close,
  title,
}: {
  children: React.ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      className="club sheet"
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header className="between">
          <h2>{title}</h2>
          <button aria-label="Close" className="round" onClick={close}>
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Roles() {
  return (
    <button
      className="switcher"
      onClick={() => window.dispatchEvent(new Event("roles"))}
    >
      <ArrowRightLeft size={15} /> Switch role
    </button>
  );
}
export function Waiting({
  error,
  label = "Customer wallet",
}: {
  error: string;
  label?: string;
}) {
  return (
    <main className="club waiting">
      {error ? (
        <>
          <p>{error}</p>
          <a className="solid" href="/">
            Open ReVisit
          </a>
        </>
      ) : (
        <Opening label={label} />
      )}
    </main>
  );
}
export function StampEditor({ pin }: { pin: string }) {
  const { c, load } = useCards();
  const [guests, update] = useState<
    { name: string; id: string; stamps: number; cycles: number }[] | null
  >(null);
  useEffect(() => {
    let active = true;
    if (c?.id && pin)
      api("retention", undefined, "GET", pin)
        .then((d) => {
          if (active) update(d.people);
        })
        .catch(() => {
          if (active) say("Unable to load member progress.");
        });
    return () => {
      active = false;
    };
  }, [c?.id, pin]);
  const [rule, edit] = useState<Rule | null>(null),
    [status, say] = useState("");
  if (!c) return null;
  const r = rule ||
    c.rule || {
      name: "Stamp club",
      items: [],
      target: 5,
      rewardId: c.rewards[0]?.id,
      enabled: true,
      perVisit: false,
    };
  return (
    <section className="rv-tool">
      <div className="flex justify-end"><PageHelp section="stamp-cards" /></div>
      <details>
        <summary>Stamp cards · {c.rule?.name || "Set up a programme"}</summary>
        <p>
          Existing stamps carry forward. New rules apply from the next
          qualifying visit.
        </p>
        <label>
          Card name
          <input
            value={r.name}
            maxLength={40}
            onChange={(e) => edit({ ...r, name: e.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Stamps needed (2–20)
            <input
              type="number"
              min={2}
              max={20}
              value={r.target || ""}
              onChange={(e) => edit({ ...r, target: +e.target.value })}
            />
          </label>
          <label>
            Count
            <select
              value={r.perVisit ? "visit" : "item"}
              onChange={(e) =>
                edit({ ...r, perVisit: e.target.value === "visit" })
              }
            >
              <option value="item">Per qualifying item</option>
              <option value="visit">Per qualifying visit</option>
            </select>
          </label>
        </div>
        <label>
          Complimentary reward
          <select
            value={r.rewardId}
            onChange={(e) => edit({ ...r, rewardId: e.target.value })}
          >
            {c.rewards.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <b>Qualifying products</b>
        <div>
          {c.menu.map((x) => (
            <button
              key={x.id}
              aria-pressed={r.items.includes(x.id)}
              className={r.items.includes(x.id) ? "primary" : ""}
              onClick={() =>
                edit({
                  ...r,
                  items: r.items.includes(x.id)
                    ? r.items.filter((id) => id !== x.id)
                    : [...r.items, x.id],
                })
              }
            >
              {x.name}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          <input
            style={{ width: 18 }}
            type="checkbox"
            checked={r.enabled}
            onChange={(e) => edit({ ...r, enabled: e.target.checked })}
          />
          Enable stamps
        </label>
        <button
          className="primary"
          onClick={async () => {
            try {
              await api("club", r, "POST", pin);
              await load();
              say("Card saved.");
            } catch (e) {
              say((e as Error).message);
            }
          }}
        >
          Save stamp card
        </button>{" "}
        {status}
      </details>
      <p>
        {c.rule?.enabled ? "Active" : "Paused"} · {c.rule?.target || 0} stamps
        for{" "}
        {c.rewards.find((x) => x.id === c.rule?.rewardId)?.name || "a reward"}
      </p>
      {guests && (
        <details>
          <summary>
            {guests.filter((g) => g.stamps > 0).length} in progress ·{" "}
            {guests.reduce((s, g) => s + g.cycles, 0)} cards completed
          </summary>
          {guests.map((g) => (
            <p key={g.id}>
              <b>{g.name}</b> · {g.stamps} stamps · {g.cycles} completed
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
