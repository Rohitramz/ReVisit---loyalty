"use client";
import { useEffect, useState } from "react";
import QR from "qrcode";
import { QrCode } from "lucide-react";
import jsQR from "jsqr";
type Entry = {
  id: string;
  type: string;
  label: string;
  date: string;
  amount: number;
  balance: number;
};
type Pass = {
  code: string;
  name: string;
  kind: string;
  cost?: number;
  minimum?: number;
  source?: string;
  expires?: string;
};
function Ticket({ p, close }: { p: Pass; close: () => void }) {
  const [url, setUrl] = useState("");
  const [now, tick] = useState(Date.now());
  useEffect(() => {
    QR.toDataURL(p.code, { width: 180 }).then(setUrl);
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [p.code]);
  const left = p.expires
    ? Math.max(0, Math.ceil((Date.parse(p.expires) - now) / 1000))
    : null;
  return (
    <div className="text-center border-t p-2">
      <b>{p.name}</b>
      <p>
        {p.kind === "offer"
          ? "Voucher" + (p.minimum ? " · Minimum ₹" + p.minimum : "")
          : p.source === "MILESTONE"
            ? "Free milestone · 0 points"
            : p.cost + " points at checkout"}
      </p>
      {left === 0 ? (
        "Expired"
      ) : (
        <>
          {url && (
            <img
              className="mx-auto"
              src={url}
              alt="Redemption QR"
              width={180}
              height={180}
            />
          )}
          <strong className="text-xl font-mono">{p.code}</strong>
          {left !== null && (
            <p>
              Time left {Math.floor(left / 60)}m {left % 60}s
            </p>
          )}
          <button
            onClick={() => {
              sessionStorage.setItem(
                "pending_ticket",
                JSON.stringify({ code: p.code, kind: p.kind }),
              );
              location.assign(
                "/staff?restaurantId=" + location.pathname.split("/").pop(),
              );
            }}
          >
            Use at staff checkout →
          </button>
          {p.source !== "MILESTONE" && (
            <button
              onClick={async () => {
                const r = await fetch("/api/passes", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...p,
                    userId: localStorage.getItem("loyalty_user_id"),
                  }),
                });
                if (r.ok) close();
              }}
            >
              Cancel code
            </button>
          )}
        </>
      )}
    </div>
  );
}
export function Statement({
  member,
  active,
}: {
  member?: string;
  active?: string;
}) {
  const [entries, set] = useState<Entry[]>([]),
    [passes, update] = useState<Pass[]>([]),
    [filter, select] = useState("");
  const [loaded, ready] = useState(false);
  useEffect(() => {
    let live = true;
    async function load() {
      const r = await fetch(
        "/api/passes?" +
          (member
            ? "member=" + member
            : "user=" + localStorage.getItem("loyalty_user_id")),
        { cache: "no-store" },
      );
      if (r.ok && live) {
        const d = await r.json();
        set(d.entries);
        update(d.passes);
        ready(true);
      }
    }
    void load();
    const timer = setInterval(load, 8000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [member, active]);
  const shown = passes.filter((p) => !active || p.code === active);
  return (
    <div className="rv-tool">
      {!member &&
        shown.map((p) => (
          <Ticket key={p.code} p={p} close={() => location.reload()} />
        ))}
      {active && loaded && !shown.length && (
        <p>This code is no longer active.</p>
      )}
      {!active && (
        <details open>
          <summary>Points statement</summary>
          <select
            aria-label="Filter points"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All activity</option>
            <option value="EARN">Visits</option>
            <option value="BONUS">Bonuses</option>
            <option value="REDEEM">Redeemed</option>
            <option value="MILESTONE">Milestones</option>
            <option value="EXPIRE">Expired</option>
          </select>
          <div className="max-h-72 overflow-y-auto">
            {entries
              .filter((e) => !filter || filter === e.type)
              .map((e) => (
                <div
                  key={e.id}
                  className="flex justify-between items-center gap-2 border-t py-3"
                >
                  <div>
                    {e.label}
                    <br />
                    <small>
                      {new Date(e.date).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </small>
                  </div>
                  <div className="text-right font-bold">
                    {e.amount > 0 ? "+" : ""}
                    {e.amount}
                    <br />
                    <small>Balance {e.balance}</small>
                  </div>
                </div>
              ))}
            {!entries.length && <p>No activity yet.</p>}
          </div>
        </details>
      )}
    </div>
  );
}
export function Scanner({ fill }: { fill: (code: string) => void }) {
  const [status, set] = useState("");
  return (
    <div>
      <label className="flex gap-2 items-center justify-center p-4 text-sm font-bold cursor-pointer rounded-xl bg-violet-50 border border-dashed border-violet-400 text-violet-800 hover:bg-violet-100 focus-within:ring-2 focus-within:ring-violet-600">
        <QrCode size={21} aria-hidden="true" /> Upload QR image
        <input
          type="file"
          className="sr-only"
          accept="image/*"

          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            fill("");
            set("Reading image…");
            try {
              const img = await createImageBitmap(file);
              const canvas = document.createElement("canvas");
              const scale = Math.min(1, 1500 / Math.max(img.width, img.height));
              canvas.width = img.width * scale;
              canvas.height = img.height * scale;
              const ctx = canvas.getContext("2d")!;
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              img.close();
              const found = jsQR(
                ctx.getImageData(0, 0, canvas.width, canvas.height).data,
                canvas.width,
                canvas.height,
              );
              if (!found || !/^[A-Z0-9]{6,10}$/.test(found.data)) throw Error();
              fill(found.data);
              set("Code scanned.");
            } catch {
              set("Could not read the QR. Enter the code instead.");
            }
          }}
        />
      </label>
      <p role="status" className="text-sm mt-2 text-center text-gray-600">
        {status || "Choose a photo or screenshot of the QR code."}
      </p>
    </div>
  );
}
