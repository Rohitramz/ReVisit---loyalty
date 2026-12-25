"use client";
import {PageHelp} from "@/components/PageHelp";
import { Opening } from "@/components/Opening";
import { useState, useEffect, useRef } from "react";
import {
  Bell,
  Star,
  Gift,
  House,
  History,
  UserRound,
  WalletCards,
  QrCode,
  ArrowUpRight,
  ChevronRight,
  Check,
  Ticket,
  Store,
  Heart,
  ChevronLeft,
  Utensils,
  ReceiptText,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  Visit,
  Mark,
  Roles,
  ScanCode,
  Waiting,
  Sheet,
  api,
  switchCafe,
  useCards,
} from "@/components/Club";
import { brands, issues, ItemRating } from "@/lib/club";
import { parseOfferRules } from "@/lib/offer-rules";
const time = (n: number) =>
  new Date(n).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function Pass({
  c,
  show,
  overview = false,
}: {
  overview?: boolean;
  c: Card;
  show: () => void;
}) {
  return (
    <button
      onClick={show}
      className={"bank tone" + brands.indexOf(c.name)}
      aria-label={
        overview ? "Open " + c.name : "Show " + c.name + " membership"
      }
    >
      <svg aria-hidden="true" viewBox="0 0 400 224" preserveAspectRatio="none">
        {Array.from({ length: 34 }, (_, i) => (
          <ellipse
            key={i}
            cx={330 + i * 2}
            cy={110 + i * 1.3}
            rx={92 + i * 2.7}
            ry={32 + i * 2.6}
            transform={"rotate(" + (-46 + i * 0.9) + " 340 130)"}
            stroke="white"
            fill="none"
            opacity=".28"
            strokeWidth=".8"
          />
        ))}
      </svg>
      <span className="between">
        <span className="inline">
          <i>
            <Mark name={c.name} />
          </i>
          {c.name}
        </span>
        <span className="tier">
          <Star size={13} fill="currentColor" />
          {c.tier.name}
        </span>
      </span>
      <span className="balance">
        <small>Available points</small>
        <strong>{c.points.toLocaleString("en-IN")}</strong>
      </span>
      <span className="between">
        <span className="cardid">
          {c.customer}　·　{c.number.slice(0, 5)} {c.number.slice(5)}
        </span>
        {overview ? <ArrowUpRight size={26} /> : <QrCode size={28} />}
      </span>
    </button>
  );
}
function Rate({ c, t, done }: { c: Card; t: Visit; done: () => void }) {
  const [items, set] = useState<ItemRating[]>(
    t.receipt!.lines.map((l) => ({
      id: l.id,
      score: 0,
      issue: "",
      favorite: false,
    })),
  );
  const [ratings, rate] = useState({
    food: 0,
    service: 0,
    ambience: 0,
    value: 0,
  });
  const [comment, write] = useState(""),
    [busy, wait] = useState(false),
    [err, say] = useState("");
  const stars = (name: string, value: number, change: (n: number) => void) => (
    <div className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button aria-label={name + " " + n} key={n} onClick={() => change(n)}>
          <Star
            size={24}
            color={value >= n ? "#d97706" : "#d4cce1"}
            fill={value >= n ? "#ffbd45" : "none"}
          />
        </button>
      ))}
    </div>
  );
  const ready =
    items.every((i) => i.score) && Object.values(ratings).every(Boolean);
  async function send(enhanced: boolean) {
    wait(true);
    try {
      await api("customer/feedback", {
        userId: c.uid,
        restaurantId: c.id,
        transactionId: t.id,
        items,
        ratings,
        comment,
        feedbackMode: enhanced ? "ENHANCED" : "NORMAL",
      });
      done();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {c.name} · {time(t.at)}
      </p>
      <h3>What you ordered</h3>
      {t.receipt!.lines.map((l, i) => {
        const item = items[i];
        const update = (v: Partial<ItemRating>) =>
          set(items.map((x, k) => (k === i ? { ...x, ...v } : x)));
        return (
          <div className="line" key={l.id}>
            <div className="between">
              <b>
                {l.name} × {l.qty}
              </b>
              {stars(l.name, item.score, (n) =>
                update({ score: n, issue: "", favorite: false }),
              )}
            </div>
            {item.score >= 4 ? (
              <button
                className="soft"
                aria-pressed={item.favorite}
                onClick={() => update({ favorite: !item.favorite })}
              >
                <Heart
                  size={16}
                  fill={item.favorite ? "currentColor" : "none"}
                />{" "}
                {item.favorite ? "Favourite" : "Mark favourite"}
              </button>
            ) : (
              item.score > 0 && (
                <select
                  aria-label={"Issue with " + l.name}
                  value={item.issue}
                  onChange={(e) => update({ issue: e.target.value })}
                >
                  <option value="">What could improve?</option>
                  {issues.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )
            )}
          </div>
        );
      })}
      <h3>Your visit</h3>
      {(Object.keys(ratings) as (keyof typeof ratings)[]).map((k) => (
        <div className="between capitalize" key={k}>
          <b>{k}</b>
          {stars(k, ratings[k], (n) => rate({ ...ratings, [k]: n }))}
        </div>
      ))}
      <textarea
        aria-label="Comment"
        placeholder="Tell the team more for enhanced feedback"
        maxLength={600}
        value={comment}
        onChange={(e) => write(e.target.value)}
      />
      <p>
        {err ||
          (!ready
            ? "Rate each item and all four parts of your visit."
            : "Choose one reward per visit.")}
      </p>
      <button
        disabled={!ready || busy}
        className="solid"
        onClick={() => send(false)}
      >
        Submit · +{c.normal} points
      </button>
      <button
        disabled={
          !ready || busy || (!comment.trim() && !items.some((i) => i.issue))
        }
        className="soft wide"
        onClick={() => send(true)}
      >
        Enhanced · +{c.enhanced} points
      </button>
    </>
  );
}
export default function Wallet() {
  const { cards, c, load, error, say } = useCards();
  const [tab, go] = useState(() =>
      typeof window !== "undefined" && window.location.pathname === "/c/home"
        ? "Cards"
        : "Home",
    ),
    [modal, open] = useState(""),
    [tx, select] = useState(""),
    [code, ticket] = useState(""),
    [filter, sort] = useState("All"),
    [busy, wait] = useState(false),
    [info, notify] = useState(""),
    [focus, highlight] = useState(""),
    [campaign, link] = useState("");
  const [opening, setOpening] = useState("");
  const init = useRef(false);
  useEffect(() => {
    if (!c || init.current) return;
    init.current = true;
    const q = new URLSearchParams(location.search);
    if (location.pathname === "/c/home") go("Cards");
    if (q.get("offer")) {
      highlight(q.get("offer")!);
      link(q.get("campaign") || "");
      go("Rewards");
    }
    if (location.pathname === "/c/inbox") go("Inbox");
    if (q.get("tab")) go(q.get("tab")!);
    if (
      q.get("rate") &&
      c.activity.some((t) => t.id === q.get("rate") && !t.done && t.receipt)
    ) {
      select(q.get("rate")!);
      open("Rate visit");
    }
  }, [c]);
  useEffect(() => {
    if (info) {
      const t = setTimeout(() => notify(""), 4200);
      return () => clearTimeout(t);
    }
  }, [info]);
  useEffect(() => {
    const back = () => {
      if (location.pathname === "/c/home") {
        go("Cards");
        open("");
      } else {
        go("Home");
        open("");
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  if (opening) return <Opening label={opening} />;
  if (!c) return <Waiting error={error} />;
  const active = c,
    unread = c.messages.filter((m) => !m.readAt).length;
  const visits = c.activity.filter((t) => t.type === "EARN"),
    pending = visits.filter((t) => !t.done && t.receipt);
  const current = cards.flatMap((x) => x.activity).find((t) => t.id === tx);
  const chosen = c.tickets.find((p) => p.code === code);
  const goal = c.rewards.find((x) => x.pointsCost > c.points),
    rule = c.rule;
  const history = [c]
    .flatMap((card) => card.activity.map((t) => ({ ...t, card })))
    .sort((a, b) => b.at - a.at);
  function navigate(s: string) {
    go(s);
    open("");
    window.scrollTo(0, 0);
  }
  async function enterCafe(x: Card) {
    if (busy) return;
    wait(true);
    setOpening(x.name);
    try {
      if (x.id !== active.id) {
        await switchCafe(x.id);
        const data = await load();
        if (data?.current !== x.id)
          throw Error("Please try opening this card again.");
      }
      sort("All");
      highlight("");
      link("");
      notify("");
      window.history.pushState(null, "", "/c/" + x.id);
      navigate("Home");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
      setOpening("");
    }
  }
  function staff() {
    sessionStorage.setItem("sample_phone", active.phone);
    sessionStorage.setItem(
      "pending_ticket",
      JSON.stringify({
        code: chosen?.code,
        kind: chosen?.kind,
        member: active.member,
      }),
    );
    location.assign("/staff?restaurantId=" + active.id);
  }
  async function claim(path: string, details: object) {
    wait(true);
    try {
      const d = await api("customer/" + path, {
        userId: active.uid,
        restaurantId: active.id,
        ...details,
      });
      await load();
      ticket(d.code || d.redemptionCode);
      open("Reward code");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function review(t: Visit) {
    select(t.id);
    open("Rate visit");
  }
  const actions = [
    ["My QR", QrCode, () => open("Membership")],
    ["Rewards", Gift, () => navigate("Rewards")],
    ["Feedback", MessageCircle, () => navigate("Feedback")],
    ["Menu", Utensils, () => open("Menu")],
  ] as const;
  const activity = (all: boolean) => (
    <>
      {all && (
        <select
          aria-label="Activity filter"
          value={filter}
          onChange={(e) => sort(e.target.value)}
        >
          {["All", "Earned", "Spent", "Visits"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      {history
        .filter((t) =>
          !all
            ? t.card.id === c.id
            : filter === "All" ||
              filter === t.card.name ||
              (filter === "Earned" && t.points > 0) ||
              (filter === "Spent" && t.points < 0) ||
              (filter === "Visits" && t.receipt),
        )
        .slice(0, all ? undefined : 4)
        .map((t) => (
          <button
            className="row"
            key={t.id}
            onClick={async () => {
              select(t.id);
              open("Activity details");
            }}
          >
            <i>
              <Mark name={t.card.name} size={19} />
            </i>
            <span>
              <b>{t.type === "EARN" ? t.card.name : t.description || t.type}</b>
              <small>{time(t.at)}</small>
            </span>
            <strong>
              {t.points > 0 ? "+" : ""}
              {t.points} pts
            </strong>
            <ChevronRight size={15} />
          </button>
        ))}
      {!history.length && <p>Record your first order to see activity here.</p>}
    </>
  );
  const stamps = rule?.enabled && (
    <section className="panel stamps">
      <div className="between">
        <h3>{rule.name}</h3>
        <b>
          {c.stamps} / {rule.target}
        </b>
      </div>
      <div className="stamplist">
        {Array.from({ length: rule.target }, (_, i) => (
          <i className={i < c.stamps ? "filled" : ""} key={i}>
            {i === rule.target - 1 ? (
              <Gift size={21} />
            ) : (
              <Mark name={c.name} size={21} />
            )}
          </i>
        ))}
      </div>
      <b>
        {Math.max(0, rule.target - c.stamps)} more{" "}
        {rule.target - c.stamps === 1 ? "stamp" : "stamps"} for a free{" "}
        {c.rewards.find((x) => x.id === rule.rewardId)?.name || "reward"}
      </b>
      <p>
        One per {rule.perVisit ? "qualifying visit" : "item"} ·{" "}
        {c.menu
          .filter((i) => rule.items.includes(i.id))
          .map((i) => i.name)
          .join(", ")}
      </p>
    </section>
  );
  if (tab === "Cards")
    return (
      <main className="club wallet library-home">
        <header className="between brandbar">
          <a href="/">
            Re<span>Visit</span>
          </a>
          <div className="flex items-center gap-2"><PageHelp page={tab}/><Roles /></div>
        </header>
        <div className="welcome">
          <small>YOUR LOYALTY WALLET</small>
          <h1>Hello, {c.customer}</h1>
          <p>Choose a café to see rewards, feedback and activity.</p>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="rv-cards">
          {cards.map((x) => (
            <div key={x.id}>
              <Pass c={x} overview show={() => enterCafe(x)} />
              <button
                type="button"
                className="rv-caption"
                onClick={() => enterCafe(x)}
              >
                <span>{x.tier.name} membership</span>
                <span>
                  {x.activity.filter(
                    (t) => t.type === "EARN" && !t.done && t.receipt,
                  ).length
                    ? "Feedback available"
                    : "View café"}{" "}
                  <ChevronRight size={15} />
                </span>
              </button>
            </div>
          ))}
        </div>
      </main>
    );
  const home = tab === "Home";
  return (
    <main className="club wallet">
      <header className="between brandbar">
        <a className="all-cafes" href="/c/home">
          <ChevronLeft size={18} /> All cards
        </a>
        <div className="flex items-center gap-2"><PageHelp page={tab}/><Roles /></div>
      </header>
      <div className="between welcome">
        <div>
          <small>{home ? "MY MEMBERSHIP" : c.name}</small>
          <h1>{home ? c.name : tab}</h1>
        </div>
        <button
          className="round"
          aria-label={"Inbox " + unread}
          onClick={() => navigate("Inbox")}
        >
          <Bell size={21} />
          {unread > 0 && <sup>{unread}</sup>}
        </button>
      </div>
      {(error || info) && (
        <div role="status" className="toast">
          {error || info}
        </div>
      )}
      <div className={home ? "columns" : "single"}>
        {home && (
          <div>
            <div className="solo-card">
              <Pass c={c} show={() => open("Membership")} />
            </div>
            <div className="actions">
              {actions.map(([label, Icon, fn]) => (
                <button key={label} onClick={fn}>
                  <i>
                    <Icon size={22} />
                  </i>
                  {label}
                </button>
              ))}
            </div>
            {stamps}
          </div>
        )}
        <div>
          {home && (
            <>
              {pending[0] && (
                <button className="callout" onClick={() => review(pending[0])}>
                  <span>
                    <small>VISIT FEEDBACK</small>
                    <b>How was your last visit?</b>Rate your order for up to{" "}
                    {Math.max(c.normal, c.enhanced)} points
                  </span>
                  <ArrowUpRight />
                </button>
              )}
              {c.tickets.length > 0 && (
                <button
                  className="row panel"
                  onClick={() => navigate("Rewards")}
                >
                  <i>
                    <Ticket />
                  </i>
                  <b>{c.tickets.length} ready to use</b>
                  <ChevronRight />
                </button>
              )}
              {goal && (
                <section className="panel">
                  <div className="between">
                    <b>
                      {goal.pointsCost - c.points} points to {goal.name}
                    </b>
                    <Gift size={19} />
                  </div>
                  <progress max={goal.pointsCost} value={c.points} />
                </section>
              )}
              <section className="panel">
                <div className="between">
                  <h3>Recent activity</h3>
                  <button className="link" onClick={() => navigate("Activity")}>
                    View all
                  </button>
                </div>
                {activity(false)}
              </section>
            </>
          )}
          {tab === "Activity" && (
            <section className="panel">{activity(true)}</section>
          )}
          {tab === "Profile" && (
            <section className="panel">
              <h2>{c.customer}</h2>
              <p>
                {c.name} · {c.number}
              </p>
              <p>
                {c.lifetime} lifetime points · {visits.length} visits ·{" "}
                {c.cycles} stamp cards completed
              </p>
              {c.tiers.map((t) => (
                <div className="line between" key={t.name}>
                  <b>
                    {t.name} {c.tier.name === t.name ? "✓" : ""}
                  </b>
                  <span>
                    {t.minPoints}+ pts · {t.multiplier}×
                  </span>
                </div>
              ))}
              {c.milestone && <p>Visit benefit every {c.milestone} visits.</p>}
              <button className="solid" onClick={() => open("Membership")}>
                Show membership
              </button>
            </section>
          )}
          {tab === "Feedback" && (
            <section className="panel">
              <h3>Review your orders</h3>
              {!pending.length && <p>You’re all caught up.</p>}
              {visits
                .filter((x) => x.receipt)
                .map((t) => (
                  <button
                    className="row"
                    key={t.id}
                    onClick={() => {
                      if (!t.done) review(t);
                      else {
                        select(t.id);
                        open("Activity details");
                      }
                    }}
                  >
                    <i>
                      <ReceiptText />
                    </i>
                    <span>
                      <b>{time(t.at)}</b>
                      <small>
                        {t.receipt?.lines.map((x) => x.name).join(", ")}
                      </small>
                    </span>
                    <strong>{t.done ? "Reviewed" : "Rate"}</strong>
                  </button>
                ))}
            </section>
          )}
          {tab === "Rewards" && (
            <>
              {c.tickets.map((p) => (
                <button
                  className="row panel"
                  key={p.code}
                  onClick={() => {
                    ticket(p.code);
                    open("Reward code");
                  }}
                >
                  <i>
                    <Ticket />
                  </i>
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {p.source} · {p.cost ? p.cost + " pts" : "Ready"}
                    </small>
                  </span>
                  Show QR
                </button>
              ))}
              {stamps}
              <section className="panel">
                <h3>Offers</h3>
                {!c.offers.length && <p>No more offers available.</p>}
                {c.offers.map((o) => (
                  <div className="row" key={o.id}>
                    <span>
                      <b>{o.name}</b>
                      <small>
                        {focus === o.id ? "From your inbox · " : ""}
                        {o.description || "Voucher"}{" "}
                        {parseOfferRules(o.rulesJson).minBill
                          ? "· Minimum ₹" + parseOfferRules(o.rulesJson).minBill
                          : ""}
                      </small>
                    </span>
                    <button
                      className="soft"
                      disabled={busy}
                      onClick={() =>
                        claim("offers/claim", {
                          offerId: o.id,
                          campaignId: focus === o.id ? campaign : null,
                        })
                      }
                    >
                      Claim code
                    </button>
                  </div>
                ))}
              </section>
              <section className="panel">
                <h3>Spend points</h3>
                {c.rewards.map((r) => (
                  <div className="row" key={r.id}>
                    <span>
                      <b>{r.name}</b>
                      <small>{r.pointsCost} points</small>
                    </span>
                    <button
                      className="soft"
                      disabled={busy || r.pointsCost > c.points}
                      onClick={() => claim("redeem", { rewardId: r.id })}
                    >
                      {r.pointsCost > c.points
                        ? r.pointsCost - c.points + " to go"
                        : "Redeem"}
                    </button>
                  </div>
                ))}
              </section>
            </>
          )}
          {tab === "Inbox" && (
            <section className="panel">
              {!c.messages.length && (
                <p>Updates from this restaurant will appear here.</p>
              )}
              {c.messages.map((m) => (
                <div className="line" key={m.id}>
                  <small>
                    {!m.readAt ? "● NEW · " : ""}
                    {time(+new Date(m.createdAt))}
                  </small>
                  <b>{m.title}</b>
                  <p>{m.body}</p>
                  <button
                    className="link"
                    onClick={async () => {
                      try {
                        await api("customer/inbox/read", {
                          userId: c.uid,
                          messageId: m.id,
                        });
                        await load();
                        if (m.ctaHref?.startsWith("/c/"))
                          location.assign(m.ctaHref);
                      } catch (e) {
                        notify((e as Error).message);
                      }
                    }}
                  >
                    {m.ctaLabel || "Mark read"} →
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <nav>
        {(
          [
            ["Home", House],
            ["Feedback", MessageCircle],
            ["Rewards", Gift],
            ["Activity", History],
            ["Profile", UserRound],
          ] as const
        ).map(([label, Icon]) => (
          <button
            key={label}
            aria-current={tab === label ? "page" : undefined}
            onClick={() => navigate(label)}
          >
            <Icon size={21} />
            {label}
          </button>
        ))}
      </nav>
      {modal && (
        <Sheet title={modal} close={() => open("")}>
          {modal === "Rate visit" && current?.receipt && (
            <Rate
              c={c}
              t={current}
              done={async () => {
                await load();
                open("");
                notify("Feedback saved. Your wallet is up to date.");
              }}
            />
          )}
          {modal === "Menu" &&
            c.menu.map((l) => (
              <div key={l.id} className="line between">
                <b>{l.name}</b>₹{l.price}
              </div>
            ))}
          {modal === "Activity details" && current && (
            <>
              <p>
                {c.name} · {time(current.at)}
              </p>
              {current.receipt?.lines.map((l) => (
                <div className="line between" key={l.id}>
                  <b>
                    {l.qty} × {l.name}
                  </b>

                  {current.feedback?.items?.find((i) => i.id === l.id)?.score &&
                    " · " +
                      current.feedback.items.find((i) => i.id === l.id)?.score +
                      "★"}
                </div>
              ))}
              {current.receipt && <p>{current.receipt.stamps} stamps</p>}
              <b>
                {current.description || current.type} · {current.points} points
              </b>
              <p>{current.feedback?.comment}</p>
              {!current.done && current.receipt && (
                <button className="solid" onClick={() => review(current)}>
                  Rate visit
                </button>
              )}
            </>
          )}
          {modal === "Membership" && (
            <div className="text-center">
              <h3>
                {c.name} · {c.customer}
              </h3>
              <ScanCode value={"RV:" + c.number} />
              <b>{c.number}</b>
              <p>
                {c.points} points · {c.tier.name}
              </p>
              <button className="solid" onClick={staff}>
                Continue as staff
              </button>
            </div>
          )}
          {modal === "Reward code" &&
            (chosen ? (
              <div className="text-center">
                <h3>{chosen.name}</h3>
                <ScanCode value={chosen.code} />
                <b>{chosen.code}</b>
                <p>
                  {chosen.cost
                    ? chosen.cost + " points at redemption"
                    : chosen.source}
                  {chosen.expires
                    ? " · Until " + time(+new Date(chosen.expires))
                    : ""}
                </p>
                <button className="solid" onClick={staff}>
                  Continue as staff
                </button>
                {["POINTS", "Offer"].includes(chosen.source) && (
                  <button
                    className="link"
                    onClick={async () => {
                      try {
                        await api(
                          "passes",
                          { userId: c.uid, kind: chosen.kind, code },
                          "DELETE",
                        );
                        await load();
                        open("");
                      } catch (e) {
                        notify((e as Error).message);
                      }
                    }}
                  >
                    Release unused code
                  </button>
                )}
              </div>
            ) : (
              <p>Code no longer active.</p>
            ))}
        </Sheet>
      )}
    </main>
  );
}
