"use client";
import {PageHelp} from "@/components/PageHelp";
import { useEffect, useState, useRef } from "react";
import {
  Search,
  Plus,
  Minus,
  ScanLine,
  Camera,
  Check,
  ShoppingBag,
  ImageUp,
  Coffee,
  Croissant,
  Utensils,
  Cookie,
  Salad,
} from "lucide-react";
import jsQR from "jsqr";
import { api, Roles, Waiting, Sheet, Mark, useCards } from "@/components/Club";
import { numberFor, preview, stampsFor, Receipt } from "@/lib/club";
type Member = {
  id: string;
  user: { id: string; name: string; phoneNumber: string };
};
function Scan({ accept }: { accept: (s: string) => void }) {
  const video = useRef<HTMLVideoElement>(null),
    [info, say] = useState(""),
    [live, on] = useState(false);
  const ref = useRef(accept);
  ref.current = accept;
  function decode(source: CanvasImageSource, w: number, h: number) {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 1100 / Math.max(w, h));
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const result = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    if (result) {
      ref.current(result.data);
      return true;
    }
  }
  useEffect(() => {
    if (!live) return;
    let stopped = false,
      stream: MediaStream | undefined,
      timer: number;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (stopped) {
          stop();
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        if (stopped) return;
        timer = window.setInterval(() => {
          if (v.videoWidth && decode(v, v.videoWidth, v.videoHeight)) on(false);
        }, 280);
      } catch {
        on(false);
        say("Camera unavailable. Upload an image or type the code.");
      }
    })();
    return () => {
      stopped = true;
      stop();
      clearInterval(timer);
    };
  }, [live]);
  return (
    <>
      <div className="inline">
        <button className="soft" onClick={() => on(!live)}>
          <Camera size={17} />
          {live ? "Stop" : "Live camera"}
        </button>
        <label className="soft">
          <ImageUp size={17} />
          Upload QR
          <input
            type="file"
            className="sr-only"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const img = await createImageBitmap(file);
                if (!decode(img, img.width, img.height)) throw Error();
                img.close();
              } catch {
                say("Try a clear QR photo or type the code.");
              }
            }}
          />
        </label>
      </div>
      {live && (
        <video className="w-full rounded-xl" playsInline muted ref={video} />
      )}
      <p>{info}</p>
    </>
  );
}
export default function Staff() {
  const { c, load, error, say } = useCards();
  const [customerQuery, searchCustomers] = useState("");
  const [menuQuery, searchMenu] = useState("");
  const [picking, setPicking] = useState(false);
  const [members, set] = useState<Member[]>([]),
    [qty, change] = useState<Record<string, number>>({}),
    [category, filter] = useState("All"),
    [scan, show] = useState(""),
    [typed, type] = useState(""),
    [voucher, apply] = useState(""),
    [reward, check] = useState(""),
    [busy, wait] = useState(false),
    [result, done] = useState<Receipt | null>(null),
    [msg, notify] = useState("");
  const key = useRef("");
  useEffect(() => {
    api("review").then((d) => set(d?.memberships || []));
    const raw = sessionStorage.getItem("pending_ticket");
    if (raw) {
      sessionStorage.removeItem("pending_ticket");
      const x = JSON.parse(raw);
      if (x.kind === "offer") apply(x.code);
      if (x.kind === "reward") check(x.code);
    }
  }, []);
  if (!c) return <Waiting error={error} label="Staff portal" />;
  const card = c;
  const term = customerQuery.trim().toLowerCase().replace(/[ -]/g, "");
  const matches = members.filter(m =>
    [m.user.name, m.user.phoneNumber, numberFor(m.id)].some(value =>
      value.toLowerCase().replace(/[ -]/g, "").includes(term)));
  const visibleItems = c.menu.filter(item =>
    (category === "All" || category === item.category) &&
    (item.name + " " + (item.category || "")).toLowerCase().includes(menuQuery.trim().toLowerCase()));

  const lines = c.menu
    .filter((i) => qty[i.id])
    .map((i) => ({ ...i, qty: qty[i.id] }));
  const offers = c.tickets.filter((x) => x.offer);
  const selected = offers.find((x) => x.code === voucher);
  const bill = preview(
      lines,
      c,
      c.tier.multiplier,
      selected?.offer || undefined,
    ),
    stamp = stampsFor(c.rule, lines, c.stamps);
  function update(id: string, n: number) {
    done(null);
    notify("");
    key.current = "";
    change({ ...qty, [id]: Math.max(0, Math.min(20, n)) });
  }
  async function choose(m: Member) {
    if (busy) return;
    setPicking(false);
    searchCustomers("");
    searchMenu("");
    filter("All");
    if (m.id === card.member) { show(""); return; }
    wait(true);
    show("");
    notify("");
    type("");
    change({});
    check("");
    apply("");
    done(null);
    key.current = "";
    localStorage.setItem("loyalty_user_id", m.user.id);
    sessionStorage.setItem("sample_phone", m.user.phoneNumber);
    await load(m.user.id);
    wait(false);
  }
  function identify(raw: string) {
    const s = raw.trim().toUpperCase().replaceAll(" ", "");
    if (scan === "Identify member") {
      const m = members.find(
        (x) =>
          numberFor(x.id) === s.replace(/^RV:/, "") || x.user.phoneNumber === s,
      );
      if (m) {
        void choose(m);
        return;
      }
    } else {
      const hit = card.tickets.find((x) => x.code === s);
      if (hit) {
        if (hit.offer) apply(hit.code);
        else check(hit.code);
        show("");
        type("");
        notify("");
        return;
      }
    }
    notify("Code not recognised for this restaurant or member.");
  }
  async function logVisit() {
    if (busy) return;
    key.current ||= crypto.randomUUID();
    wait(true);
    notify("");
    try {
      const res = await api("staff/award", {
        restaurantId: card.id,
        member: card.member,
        key: key.current,
        items: lines.map(({ id, qty }) => ({ id, qty })),
        code: voucher,
      });
      done(res.receipt);
      key.current = "";
      change({});
      apply("");
      await load();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function redeem() {
    wait(true);
    try {
      const r = await api("staff/redeem", {
        restaurantId: card.id,
        member: card.member,
        redemptionCode: reward,
      });
      check("");
      notify(r.rewardName + " redeemed · " + r.cost + " pts");
      await load();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="club till">
      <header className="between brandbar">
        <a href="/">
          Re<span>Visit</span>
        </a>
        <div className="flex items-center gap-2"><PageHelp page="Staff"/><Roles /></div>
      </header>
      <div className="between welcome">
        <div>
          <small>STAFF PORTAL</small>
          <h1>{c.name}</h1>
        </div>
        <Mark name={c.name} size={36} />
      </div>
      {!scan && msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
      <div className="columns">
        <div>
          <section className="panel">
            <div className="between">
              <h3>Customer</h3>
              <button
                className="soft"
                onClick={() => {
                  notify("");
                  show("Identify member");
                }}
              >
                <ScanLine size={17} />
                Scan card
              </button>
            </div>
            <div onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPicking(false);
            }} onKeyDown={event => {
              if (event.key === "Escape") setPicking(false);
            }}>
              <label className="rv-search">
                <Search size={18}/>
                <input type="search" aria-label="Find customer" autoComplete="off"
                  placeholder="Name, phone or card number" disabled={busy}
                  value={customerQuery} onFocus={() => setPicking(true)}
                  onClick={() => setPicking(true)}
                  onChange={event => { searchCustomers(event.target.value); setPicking(true); }}
                  onKeyDown={event => {
                    if (event.key === "Enter" && matches.length === 1) void choose(matches[0]);
                  }}/>
              </label>
              {picking && <div className="rv-hits">
                {matches.map(m => <button type="button" key={m.id} disabled={busy}
                  onMouseDown={event => event.preventDefault()} onClick={() => void choose(m)}>
                  <b>{m.user.name}</b><span>•••• {m.user.phoneNumber.slice(-4)} · {numberFor(m.id)}</span>
                </button>)}
                {!matches.length && <p className="p-3" role="status">No match. Check the number or scan the card.</p>}
              </div>}
            </div>
            {term && <p role="status">Select a customer or clear the search to continue.</p>}
            <b>{c.customer} · {numberFor(c.member)}</b>
            <p>
              {c.tier.name} · {c.points} pts · {c.stamps}{" "}
              {c.stamps === 1 ? "stamp" : "stamps"} · {c.tickets.length} active
              codes
            </p>
            <div className="mobile-jumps">
              <a href="#redeem">Redeem reward</a>
              <a href="#visit">Review visit ↓</a>
            </div>
          </section>
          <section className="panel">
            <h3>What did they have?</h3>
            <p>Tap again to add another.</p>
            <label className="rv-search">
              <Search size={18}/>
              <input type="search" aria-label="Search menu" placeholder="Search items or categories"
                value={menuQuery} onChange={event => {searchMenu(event.target.value); filter("All");}}/>
            </label>
            <div className="pills">
              {["All", ...new Set(c.menu.map((x) => x.category))].map((x) => (
                <button
                  aria-pressed={category === x}
                  key={x}
                  onClick={() => filter(x || "All")}
                >
                  {x}
                </button>
              ))}
            </div>
            {!visibleItems.length && <p role="status">No items found. <button className="soft" onClick={() => {searchMenu("");filter("All");}}>Clear filters</button></p>}
            <div className="products">
              {visibleItems.map((x) => {
                  const Icon = /coffee|tea|drinks/i.test(x.category || "")
                    ? Coffee
                    : /pastry|bakery/i.test(x.category || "")
                      ? Croissant
                      : /cookies|dessert/i.test(x.category || "")
                        ? Cookie
                        : /sides/i.test(x.category || "")
                          ? Salad
                          : Utensils;
                  return (
                    <button
                      key={x.id}
                      aria-label={"Add " + x.name}
                      disabled={busy || qty[x.id] >= 20}
                      className={qty[x.id] ? "picked" : ""}
                      onClick={() => {
                        done(null);
                        update(x.id, (qty[x.id] || 0) + 1);
                      }}
                    >
                      <span className="between">
                        <Icon size={22} />
                        {qty[x.id] ? qty[x.id] + " ×" : <Plus size={17} />}
                      </span>
                      <b>{x.name}</b>
                      <small>
                        {c.rule?.enabled && c.rule.items.includes(x.id)
                          ? "Earns stamps"
                          : ""}
                      </small>
                    </button>
                  );
                })}
            </div>
          </section>
        </div>
        <div>
          <section className="panel" id="redeem">
            <div className="between">
              <h3>Redeem a reward</h3>
              <button
                className="link"
                onClick={() => {
                  notify("");
                  show("Scan or enter code");
                }}
              >
                Scan code
              </button>
            </div>
            <select
              aria-label="Reward"
              value={reward}
              onChange={(e) => check(e.target.value)}
            >
              <option value="">Choose a reward</option>
              {c.tickets
                .filter((x) => !x.offer)
                .map((x) => (
                  <option key={x.code} value={x.code}>
                    {x.name} · {x.cost ? x.cost + " points" : "Free"} · {x.code}
                  </option>
                ))}
            </select>
            <button
              className="soft wide"
              disabled={!reward || busy || !!term}
              onClick={redeem}
            >
              Redeem reward
            </button>
          </section>
          <section className="panel order" id="visit">
            <div className="between">
              <h3>This visit</h3>
              <ShoppingBag size={20} />
            </div>
            {!lines.length && (
              <p>Select what they had to unlock dish feedback.</p>
            )}
            {lines.map((x) => (
              <div key={x.id} className="row">
                <span>
                  <b>{x.name}</b>
                </span>
                <button
                  disabled={busy}
                  className="round"
                  aria-label={"Remove " + x.name}
                  onClick={() => update(x.id, x.qty - 1)}
                >
                  <Minus size={16} />
                </button>
                {x.qty}
                <button
                  disabled={busy || x.qty >= 20}
                  className="round"
                  aria-label={"Increase " + x.name}
                  onClick={() => update(x.id, x.qty + 1)}
                >
                  <Plus size={16} />
                </button>
              </div>
            ))}
            <select
              aria-label="Voucher"
              disabled={busy}
              value={voucher}
              onChange={(e) => {
                apply(e.target.value);
                key.current = "";
              }}
            >
              <option value="">Add a voucher (optional)</option>
              {offers.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </select>
            {selected?.offer?.type === "FREE_ITEM" && (
              <p>Hand over the complimentary item separately.</p>
            )}
            {selected && bill.gross < bill.minimum && (
              <p>This visit does not meet the voucher minimum.</p>
            )}
            {selected && lines.length > 0 && bill.net <= 0 && (
              <p>This voucher needs additional items.</p>
            )}
            {selected &&
              bill.discount > 0 &&
              bill.gross >= bill.minimum &&
              bill.net > 0 && (
                <p className="pos-note">
                  Apply{" "}
                  {selected.offer?.type === "PERCENT_OFF"
                    ? selected.offer.value + "%"
                    : "₹" + bill.discount}{" "}
                  off on your POS
                  {selected.offer?.type === "PERCENT_OFF"
                    ? " (₹" + bill.discount + " based on selected items)"
                    : ""}
                  .
                </p>
              )}
            {!!lines.length && (
              <p className="benefits">
                +{bill.points + bill.bonus} points{" "}
                {stamp.stamps > 0 &&
                  " · +" +
                    stamp.stamps +
                    (stamp.stamps === 1 ? " stamp" : " stamps")}{" "}
                {stamp.cycles > 0 &&
                  " · " +
                    stamp.cycles +
                    (stamp.cycles === 1
                      ? " reward unlocked"
                      : " rewards unlocked")}
              </p>
            )}
            <button
              className="solid"
              disabled={
                busy ||
                !!term || bill.net <= 0 ||
                bill.gross < bill.minimum ||
                (!!voucher && !selected)
              }
              onClick={logVisit}
            >
              {busy ? "Updating…" : "Save visit"}
            </button>
            <small>Handle billing and discounts on your POS.</small>
            {result && (
              <div className="success" role="status">
                <Check /> Visit saved · Feedback unlocked
                {result.discount > 0 && (
                  <b>POS discount · ₹{result.discount}</b>
                )}
                <a className="link" href={"/c/" + c.id}>
                  Open {c.customer}’s wallet →
                </a>
              </div>
            )}
          </section>
        </div>
      </div>
      {scan && (
        <Sheet
          title={scan}
          close={() => {
            show("");
            type("");
            notify("");
          }}
        >
          <Scan accept={identify} />
          <input
            autoComplete="off"
            placeholder={
              scan === "Identify member"
                ? "Membership number or phone"
                : "Reward or voucher code"
            }
            value={typed}
            onChange={(e) => type(e.target.value)}
          />
          <button className="solid" onClick={() => identify(typed)}>
            Continue
          </button>
          <p>{msg}</p>
        </Sheet>
      )}
    </main>
  );
}
