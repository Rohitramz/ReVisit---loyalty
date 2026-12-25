"use client";
import { Opening } from "./Opening";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ReVisitLogo } from "./ReVisitLogo";
import { Store, Wallet, Receipt, ArrowUpRight } from "lucide-react";
type Review = {
  name: string;
  cafes: { id: string; name: string }[];
  id: string;
  dashboardPin: string;
  memberships: {
    id: string;
    user: { id: string; name: string; phoneNumber: string };
  }[];
};
const actions = [
  [
    "Owner dashboard",
    "Choose an audience, send a voucher and follow its results.",
    Store,
  ],
  [
    "Customer wallet",
    "Try a sample member, check the inbox and claim a reward.",
    Wallet,
  ],
  [
    "Staff portal",
    "Log a visit, collect dish feedback and redeem rewards.",
    Receipt,
  ],
] as const;
async function load(action?: string, name?: string) {
  const r = await fetch(
    "/api/review",
    action
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Revisit": "review",
          },
          body: JSON.stringify({ action, name }),
        }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      "Could not open the sample café. Retry or check the database setup.",
    );
  return r.json();
}
export function Review() {
  const path = usePathname();
  const home = path === "/";
  const [data, setData] = useState<Review | null>(null);
  const [person, setPerson] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    load()
      .then((d) => {
        setData(d);
        setPerson(localStorage.getItem("loyalty_user_id") || "");
      })
      .catch((e) => setError(e.message));
  }, [path]);
  useEffect(() => {
    const roles = () => {
      void load().then((d) => {
        setData(d);
        setPerson(localStorage.getItem("loyalty_user_id") || "");
      });
    };
    window.addEventListener("roles", roles);
    return () => window.removeEventListener("roles", roles);
  }, []);
  const current =
    data?.memberships.find((m) => m.user.id === person) || data?.memberships[0];
  const [label, setLabel] = useState("ReVisit");
  async function enter(role: number, id?: string, reset = false) {
    if (busy) return;
    setLabel(actions[role]?.[0] || "Customer wallet");
    setBusy(true);
    setError("");
    try {
      const d: Review = await load(reset ? "reset" : "start");
      setData(d);
      const u =
        d.memberships.find((m) => m.user.id === (id || person))?.user ||
        d.memberships[0].user;
      sessionStorage.setItem("revisit_dash_" + d.id, d.dashboardPin);
      localStorage.setItem("loyalty_user_id", u.id);
      sessionStorage.setItem("sample_phone", u.phoneNumber);
      location.assign(
        [
          "/dashboard/" + d.id,
          "/c/home",
          "/staff?restaurantId=" + d.id,
          "/c/" + d.id + "?tab=Inbox",
          "/",
        ][role],
      );
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  useEffect(() => {
    const toggle = () => setOpen(true);
    window.addEventListener("roles", toggle);
    return () => window.removeEventListener("roles", toggle);
  }, []);
  useEffect(() => {
    const reset = () => setBusy(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  if (busy) return <Opening label={label} />;
  const picker = (
    <div className="flex flex-wrap items-center gap-2">
      {data && (
        <select
          className="bg-violet-50 p-2 rounded-xl"
          aria-label="Restaurant"
          value={data.id}
          onChange={async (e) => {
            try {
              const d = await load("switch", e.target.value);
              sessionStorage.setItem("revisit_dash_" + d.id, d.dashboardPin);
              location.assign(
                home
                  ? "/"
                  : path.startsWith("/dashboard")
                    ? "/dashboard/" + d.id
                    : path.startsWith("/staff")
                      ? "/staff?restaurantId=" + d.id
                      : "/c/" + d.id,
              );
            } catch {
              setError("Try reopening the demo.");
            }
          }}
        >
          {data.cafes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {current && (
        <select
          className="rounded-xl px-3 py-2 text-sm bg-violet-50 text-violet-950"
          aria-label="Sample member"
          value={current.user.id}
          onChange={(e) => enter(1, e.target.value)}
        >
          {data?.memberships.map((m) => (
            <option key={m.id} value={m.user.id}>
              {m.user.name} · {m.user.phoneNumber}
            </option>
          ))}
        </select>
      )}
      <button
        className="rv-link"
        onClick={async () => {
          const name = prompt("Choose a sample name (32 characters or fewer)");
          if (!name?.trim()) return;
          try {
            if (!data) await load("start");
            const u = await load("add", name);
            await enter(1, u.userId);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        + New member
      </button>
      {data && (
        <button
          className="rv-link"
          onClick={() => {
            if (
              confirm("Reset all three sample restaurants and your activity?")
            )
              enter(4, undefined, true);
          }}
        >
          Reset
        </button>
      )}
    </div>
  );
  if (!open && (path.startsWith("/c/") || path === "/staff")) return null;
  if (!home)
    return (
      <div className="fixed bottom-4 right-4 z-[999] role-dock text-sm text-gray-900">
        {open && (
          <div className="mb-2 p-5 bg-white shadow-xl border border-violet-100 rounded-2xl w-72 max-w-[90vw]">
            <a href="/" className="rv-link">
              ReVisit home ↗
            </a>
            <p className="my-2 font-bold">{data?.name} · Sample</p>
            {picker}
            {[
              "Owner dashboard",
              "Customer wallet",
              "Staff portal",
              "Inbox",
            ].map((s, i) => (
              <button
                key={s}
                disabled={busy}
                className="block w-full text-left p-2 mt-2 rounded-lg hover:bg-violet-50"
                onClick={() => enter(i)}
              >
                {s} →
              </button>
            ))}
            {error}
          </div>
        )}
        <button className="role-btn" onClick={() => setOpen(!open)}>
          {open ? "Close ×" : "Switch role"}
        </button>
      </div>
    );
  return (
    <main className="min-h-screen texture-bg px-5 py-12 flex flex-col items-center justify-center text-gray-950">
      <ReVisitLogo size="lg" />
      <p className="mt-10 uppercase tracking-[.2em] text-xs font-black text-violet-700">
        Interactive sample · 3 restaurants
      </p>
      <h2 className="text-center text-4xl md:text-6xl font-black tracking-tight mt-4">
        Three restaurants. One wallet.
      </h2>
      <p className="text-center max-w-xl text-gray-600 my-5">
        Explore a loyalty programme with 20 fictional customers. Every action
        updates your own café for 24 hours.
      </p>
      <div className="grid gap-4 md:grid-cols-3 max-w-5xl w-full my-6">
        {actions.map(([label, desc, Icon], i) => (
          <button
            key={label}
            disabled={busy}
            onClick={() => enter(i)}
            className="group rounded-3xl p-7 text-left bg-white border border-violet-100 hover:border-violet-500 hover:shadow-xl transition-all"
          >
            <div className="flex justify-between items-center mb-8 text-violet-600">
              <Icon size={32} />
              <ArrowUpRight />
            </div>
            <strong className="block text-xl mb-2">{label}</strong>
            <span className="block text-gray-600">{desc}</span>
          </button>
        ))}
      </div>
      <div className="text-sm text-gray-600 max-w-5xl w-full p-5 rounded-2xl bg-white/70 flex flex-wrap justify-between items-center gap-4">
        <span>Start with Asha. Try her coffee card at Banyan.</span>
        {picker}
      </div>
      <p role="status" className="text-violet-800 mt-4">
        {busy ? "Opening your café…" : error}
      </p>
    </main>
  );
}
