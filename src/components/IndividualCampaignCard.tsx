"use client"

import { useEffect, useMemo, useState } from "react"
import { Megaphone, Copy, RefreshCw } from "lucide-react"

export type IndividualCampaignContext = {
  name: string
  tierName: string
  pointsBalance: number
  lifetimePoints: number
  rfmSegment: string
  recencyDays: number | null
  visitsLast30Days: number
  nextTier: { name: string; minPoints: number } | null
  pointsToNextTier: number
}

const GOALS = [
  { id: "winback", label: "Win-back / nudge", desc: "They’ve been quiet — bring them back" },
  { id: "vip", label: "Thank VIP", desc: "High value or Champions — appreciation" },
  { id: "tier", label: "Tier progress", desc: "Points to next tier (if applicable)" },
  { id: "activate", label: "First visit", desc: "No paid visit yet — activation" },
  { id: "custom", label: "Custom", desc: "Write your own" },
] as const

export function buildIndividualCampaignDraft(goal: string, ctx: IndividualCampaignContext): string {
  const first = ctx.name.split(/\s+/)[0] || "there"
  const tier = ctx.tierName || "Member"
  const pts = ctx.pointsBalance.toLocaleString()
  const life = ctx.lifetimePoints.toLocaleString()

  if (goal === "activate") {
    return `Hi ${first} — welcome to [Restaurant]! Complete your first visit this week and enjoy [welcome offer]. We’d love to meet you. (Mock — not sent.)`
  }

  if (ctx.recencyDays === null) {
    return `Hi ${first} — thanks for joining [Restaurant]. We’d love to host your first visit — show this for [welcome offer]. You’re on ${tier} with ${pts} pts ready to use. (Mock — not sent.)`
  }
  if (goal === "winback") {
    return `Hi ${first}, we miss you at [Restaurant]. Come back within 7 days and redeem [win-back offer]. Your ${tier} perks are still here — ${pts} pts on your balance. (Mock — not sent.)`
  }
  if (goal === "vip") {
    return `Hi ${first} — you’re one of our best guests (${life} lifetime pts, ${tier}). Thank you! On your next visit, enjoy [VIP perk]. (Mock — not sent.)`
  }
  if (goal === "tier" && ctx.nextTier && ctx.pointsToNextTier > 0) {
    return `Hi ${first}! You’re ${ctx.pointsToNextTier.toLocaleString()} pts away from ${ctx.nextTier.name}. Visit soon and you’ll unlock [tier benefit]. Current balance: ${pts} pts. (Mock — not sent.)`
  }
  if (goal === "custom") {
    return `Hi ${first} — [your message]. They’re on ${tier} with ${pts} pts · last visit ${ctx.recencyDays ?? "—"}d ago · ${ctx.visitsLast30Days} visits (30d). (Mock — not sent.)`
  }
  if (ctx.nextTier && ctx.pointsToNextTier > 0) {
    return `Hi ${first}! You’re ${ctx.pointsToNextTier.toLocaleString()} pts from ${ctx.nextTier.name}. Drop by this week — [nudge offer]. Balance ${pts} pts. (Mock — not sent.)`
  }
  return `Hi ${first} — we’d love to see you at [Restaurant] again. You have ${pts} pts as ${tier}. [Offer idea]. (Mock — not sent.)`
}

type Props = {
  context: IndividualCampaignContext
}

export function IndividualCampaignCard({ context }: Props) {
  const defaultGoal = useMemo(() => {
    if (context.recencyDays === null) return "activate"
    if (context.recencyDays > 60) return "winback"
    if (context.rfmSegment === "Champions" || context.lifetimePoints >= 250) return "vip"
    if (context.nextTier && context.pointsToNextTier > 0) return "tier"
    return "winback"
  }, [context])

  const [goal, setGoal] = useState<string>(defaultGoal)
  const [draft, setDraft] = useState("")

  useEffect(() => {
    setGoal(defaultGoal)
  }, [defaultGoal])

  useEffect(() => {
    setDraft(buildIndividualCampaignDraft(goal, context))
  }, [goal, context])

  const personalizedPreview = useMemo(
    () => buildIndividualCampaignDraft(goal, context).replace("(Mock — not sent.)", ""),
    [goal, context]
  )

  return (
    <div id="individual-campaign" className="bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden scroll-mt-24">
      <div className="bg-amber-50 border-b border-amber-100 px-6 py-3 flex items-center gap-3">
        <Megaphone className="w-4 h-4 text-amber-900 shrink-0" />
        <p className="text-xs font-black text-amber-900 uppercase tracking-wider">Mock 1:1 campaign — no messages are sent</p>
      </div>
      <div className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-gray-900">Outreach draft for this customer</h3>
            <p className="text-sm text-gray-500 font-medium mt-0.5">
              Uses their tier, points, RFM segment, recency, and tier progress where relevant.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-bold text-gray-600">
            <span className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200">
              Last visit: {context.recencyDays == null ? "—" : `${context.recencyDays}d`}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200">Visits (30d): {context.visitsLast30Days}</span>
            {context.nextTier && context.pointsToNextTier > 0 ? (
              <span className="px-2.5 py-1 rounded-lg bg-primary-50 border border-primary-100 text-primary-900">
                → {context.nextTier.name} in {context.pointsToNextTier.toLocaleString()} pts
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200">Top tier / no next tier</span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-2">Goal</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGoal(g.id)}
                className={`text-left rounded-xl border px-3 py-2 transition-all ${
                  goal === g.id
                    ? "border-primary-500 bg-primary-50 ring-2 ring-primary-500/20"
                    : "border-gray-200 bg-gray-50 hover:bg-gray-100"
                }`}
              >
                <p className="text-xs font-black text-gray-900">{g.label}</p>
                <p className="text-[10px] text-gray-500 font-medium">{g.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Message draft</p>
            <button
              type="button"
              onClick={() => setDraft(buildIndividualCampaignDraft(goal, context))}
              className="text-xs font-bold text-primary-600 flex items-center gap-1 hover:text-primary-800"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Regenerate
            </button>
          </div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full min-h-[120px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
        </div>

        <div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-2">Preview (as they’d see it)</p>
          <div className="rounded-2xl border border-gray-200 bg-gray-50/80 p-4">
            <p className="text-[11px] font-black text-gray-500 mb-1">{context.name}</p>
            <p className="text-sm text-gray-800 font-medium leading-relaxed">{personalizedPreview.trim()}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            try {
              void navigator.clipboard.writeText(draft)
            } catch {}
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black bg-gray-900 text-white hover:bg-gray-800 transition-colors"
        >
          <Copy className="w-4 h-4" /> Copy draft
        </button>
      </div>
    </div>
  )
}
