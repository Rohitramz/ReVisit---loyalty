"use client";
import { useEffect, useState, useRef } from "react";
import {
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
  if (!c) return <Waiting error={error} />;
  const card = c;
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
    key.current = "";
    change({ ...qty, [id]: Math.max(0, Math.min(20, n)) });
  }
  async function choose(m: Member) {
    if (busy) return;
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
  async function pay() {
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
        <Roles />
      </header>
      <div className="between welcome">
        <div>
          <small>STAFF CHECKOUT</small>
          <h1>{c.name}</h1>
        </div>
        <Mark name={c.name} size={36} />
      </div>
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
            <select
              aria-label="Customer"
              disabled={busy}
              value={c.member}
              onChange={(e) =>
                choose(members.find((m) => m.id === e.target.value)!)
              }
            >
              {members.map((m) => (
                <option value={m.id} key={m.id}>
                  {m.user.name} · {numberFor(m.id)}
                </option>
              ))}
            </select>
            <p>
              {c.tier.name} · {c.points} pts · {c.stamps} stamps ·{" "}
              {c.tickets.length} active codes
            </p>
          </section>
          <section className="panel">
            <h3>Menu</h3>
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
            <div className="products">
              {c.menu
                .filter((x) => category === "All" || category === x.category)
                .map((x) => {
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
                        ₹{x.price}
                        {c.rule?.enabled && c.rule.items.includes(x.id)
                          ? " · Stamp"
                          : ""}
                      </small>
                    </button>
                  );
                })}
            </div>
          </section>
        </div>
        <div>
          <section className="panel order">
            <div className="between">
              <h3>Current order</h3>
              <ShoppingBag size={20} />
            </div>
            {!lines.length && <p>Tap menu items to add them to this order.</p>}
            {lines.map((x) => (
              <div key={x.id} className="row">
                <span>
                  <b>{x.name}</b>₹{x.price * x.qty}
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
              <option value="">No voucher</option>
              {offers.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </select>
            {selected?.offer?.type === "FREE_ITEM" && (
              <p>Hand over the complimentary item separately.</p>
            )}
            <div className="between">
              <p>Subtotal</p>₹{bill.gross}
            </div>
            <div className="between">
              <p>Discount</p>−₹{bill.discount}
            </div>
            <div className="between line">
              <h3>Total</h3>
              <h2>₹{bill.net}</h2>
            </div>
            <p>
              +{bill.points + bill.bonus} points · +{stamp.stamps} stamps{" "}
              {stamp.cycles ? " · " + stamp.cycles + " free rewards" : ""}
            </p>
            {bill.minimum > bill.gross && (
              <p>Minimum ₹{bill.minimum} for this voucher</p>
            )}
            <button
              className="solid"
              disabled={
                busy ||
                bill.net <= 0 ||
                bill.gross < bill.minimum ||
                (!!voucher && !selected)
              }
              onClick={pay}
            >
              {busy ? "Updating…" : "Confirm transaction"}
            </button>
            <small>Demo only · No payment collected</small>
            {result && (
              <div className="success" role="status">
                <Check /> Recorded · ₹{result.gross - result.discount} ·{" "}
                {result.stamps} stamps
                <a className="link" href={"/c/" + c.id}>
                  Open {c.customer}’s wallet →
                </a>
              </div>
            )}
            {!scan && msg && <p role="status">{msg}</p>}
          </section>
          <section className="panel">
            <div className="between">
              <h3>Codes & rewards</h3>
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
              disabled={!reward || busy}
              onClick={redeem}
            >
              Redeem reward
            </button>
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
