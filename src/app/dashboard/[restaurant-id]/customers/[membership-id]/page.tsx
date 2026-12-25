"use client"

import {PageHelp} from "@/components/PageHelp";
import { useEffect, useMemo, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ReVisitLogo } from "@/components/ReVisitLogo"
import {Statement} from "@/components/Passes"
import {Retention} from "@/components/Retention"
import {Outreach} from "@/components/Outreach"
import { IndividualCampaignCard } from "@/components/IndividualCampaignCard"
import {
  ChevronLeft,
  LayoutDashboard,
  Phone,
  BadgeCheck,
  Gift,
  Info,
  ClipboardCopy,
  Sparkles,
  Activity,
} from "lucide-react"

type CustomerPayload = any

function healthScoreColor(score: number | null): string {
  if (score === null) return "text-gray-400"
  if (score >= 80) return "text-emerald-600"
  if (score >= 60) return "text-blue-600"
  if (score >= 40) return "text-violet-600"
  if (score >= 20) return "text-amber-600"
  return "text-red-500"
}

function healthScoreBg(score: number | null): string {
  if (score === null) return "bg-gray-100 border-gray-200"
  if (score >= 80) return "bg-emerald-50 border-emerald-200"
  if (score >= 60) return "bg-blue-50 border-blue-200"
  if (score >= 40) return "bg-violet-50 border-violet-200"
  if (score >= 20) return "bg-amber-50 border-amber-200"
  return "bg-red-50 border-red-200"
}

export default function CustomerProfilePage() {
  const router = useRouter()
  const routeParams = useParams()
  const restaurantId = String(routeParams["restaurant-id"] ?? "")
  const membershipId = String(routeParams["membership-id"] ?? "")

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [data, setData] = useState<CustomerPayload | null>(null)

  const [pin, setPin] = useState<string | null>(null)
  const [pinLoaded, setPinLoaded] = useState(false)
  const noteKey = `revisit_note_${restaurantId}_${membershipId}`
  const [note, setNote] = useState("")
  const campaignCardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const saved = localStorage.getItem(noteKey)
      if (saved) setNote(saved)
    } catch {}
  }, [noteKey])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      setPin(sessionStorage.getItem(`revisit_dash_${restaurantId}`))
    } catch {
      setPin(null)
    } finally {
      setPinLoaded(true)
    }
  }, [restaurantId])

  useEffect(() => {
    const run = async () => {
      if (!pinLoaded) return
      if (!restaurantId || !membershipId) return
      if (!pin) {
        router.push(`/dashboard/${restaurantId}`)
        return
      }
      setLoading(true)
      setError("")
      try {
        const res = await fetch(`/api/dashboard/${restaurantId}/customers/${membershipId}?pin=${pin}`)
        const json = await res.json()
        if (!res.ok || !json.success) {
          setError(json.error || "Unable to load customer profile.")
          setData(null)
        } else {
          setData(json)
        }
      } catch {
        setError("Network error.")
      }
      setLoading(false)
    }
    run()
  }, [membershipId, pin, pinLoaded, restaurantId, router])

  // IMPORTANT: hooks must run in the same order every render.
  // We intentionally compute all memoized values before any early returns.
  const c = (data?.customer ?? null) as any
  const seg = c?.segmentation ?? null
  const tier = c?.tier ?? null
  const recencyDays: number | null = seg?.recencyDays ?? null
  const totalVisits: number = c?.stats?.totalVisits ?? 0
  const totalSpent: number = c?.stats?.totalSpent ?? 0
  const avgBill: number = c?.stats?.avgBill ?? 0
  const avgRating: number | null = c?.feedback?.avgOverallRating ?? null
  const frequency90d: number = seg?.frequency90d ?? 0
  const monetary90d: number = seg?.monetary90d ?? 0
  const visitsLast30: number = c?.stats?.visitsLast30Days ?? 0
  const pointsToNext = Number(c?.pointsToNextTier ?? 0)
  const nextTierInfo = c?.nextTier as { name: string; minPoints: number } | null | undefined
  const healthScore: number | null = seg?.healthScore ?? null
  const segmentName: string = seg?.segment ?? "New"

  const individualCampaignContext = useMemo(
    () => ({
      name: String(c?.name ?? ""),
      tierName: String(tier?.name ?? "Member"),
      pointsBalance: Number(c?.pointsBalance ?? 0),
      lifetimePoints: Number(c?.lifetimePointsEarned ?? 0),
      rfmSegment: segmentName,
      recencyDays: recencyDays,
      visitsLast30Days: visitsLast30,
      nextTier: nextTierInfo ?? null,
      pointsToNextTier: pointsToNext,
    }),
    [c, tier, segmentName, recencyDays, visitsLast30, nextTierInfo, pointsToNext]
  )

  const quickInsight =
    segmentName === "Champions"
      ? { title: "Top guest. protect the habit", body: "This customer scores in your top tier. Recognition, perks, and personal touches keep them coming back.", pill: "VIP perk" }
      : segmentName === "Loyal"
        ? { title: "Solid repeat guest", body: "Steady engagement. Celebrate milestones, offer light upsells, and maintain the rhythm.", pill: "Habit reinforcement" }
        : segmentName === "Promising"
          ? { title: "Needs one more reason", body: "Middle-of-the-pack engagement. A timely nudge or specific reason to return converts them to Loyal.", pill: "Visit nudge" }
          : segmentName === "Needs Attention"
            ? { title: "Engagement is slipping", body: "Their score has dropped below average. A clear, time-bound offer can bring them back.", pill: "Win-back offer" }
            : segmentName === "Dormant"
              ? { title: "Likely churned", body: "Lowest engagement. A strong comeback offer with a compelling 'what's new' message is your best bet.", pill: "Comeback offer" }
              : { title: "Activation opportunity", body: "New member or first-time visitor. Remove friction, explain value, incentivize the first return.", pill: "Activation offer" }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#faf8fc] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin" />
      </div>
    )
  }

  if (error || !data?.customer) {
    return (
      <div className="min-h-screen bg-[#faf8fc] flex items-center justify-center p-6">
        <div className="bg-white/70 backdrop-blur-xl border border-white p-8 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] w-full max-w-md text-center">
          <div className="flex justify-center mb-5">
            <div className="w-14 h-14 bg-gradient-to-tr from-primary-500 to-primary-700 rounded-2xl flex items-center justify-center shadow-lg shadow-primary-500/30">
              <LayoutDashboard className="w-7 h-7 text-white" />
            </div>
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight mb-2">Customer Profile</h1>
          <p className="text-gray-500 font-medium mb-6">{error || "Could not load customer."}</p>
          <button onClick={() => router.push(`/dashboard/${restaurantId}`)} className="btn-primary w-full">
            Back to dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] flex text-gray-900 font-sans">
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
        <div className="p-6 border-b border-gray-100">
          <ReVisitLogo size="md" />
          <p className="text-xs text-gray-400 font-bold tracking-widest uppercase mt-4">Customer Profile</p>
        </div>
        <div className="p-4">
          <button
            onClick={() => router.push(`/dashboard/${restaurantId}`)}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all bg-gray-900/5 text-gray-900 hover:bg-gray-900/10"
          >
            <ChevronLeft className="w-5 h-5" /> Back to Customers
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-20 bg-white border-b border-gray-200 flex items-center justify-between px-8 shrink-0">
          <div>
            <h2 className="text-2xl font-black tracking-tight">{c.name} <PageHelp page="profile"/></h2>
            <div className="flex items-center gap-2 mt-1 text-sm text-gray-500 font-medium">
              <Phone className="w-4 h-4 text-primary-500" />
              {c.phone}
              <span className="text-gray-300">•</span>
              Joined {new Date(c.joinedAt).toLocaleDateString()}
              <span className="text-gray-300">•</span>
              <span className="font-black text-gray-700">{segmentName}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-sm ${healthScoreBg(healthScore)}`}>
              <Activity className={`w-4 h-4 ${healthScoreColor(healthScore)}`} />
              <div className="text-center">
                <p className={`text-lg font-black tabular-nums leading-none ${healthScoreColor(healthScore)}`}>
                  {healthScore !== null ? healthScore : "-"}
                </p>
                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mt-0.5">Health</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black border border-primary-100 bg-primary-50 text-primary-800 shadow-sm">
              <BadgeCheck className="w-4 h-4 text-primary-600" />
              {tier?.name ?? "Tier"} Member
            </span>
            <button
              onClick={() => {
                try { navigator.clipboard.writeText(String(c.phone ?? "")) } catch {}
              }}
              className="w-10 h-10 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors shadow-sm"
              title="Copy phone"
            >
              <ClipboardCopy className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Owner insight card */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 shadow-sm">
                    <Info className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Owner summary</p>
                    <h3 className="text-2xl font-black text-gray-900 tracking-tight">{quickInsight.title} <PageHelp section="guest-insight"/></h3>
                    <p className="text-sm text-gray-500 font-medium mt-1 leading-relaxed max-w-2xl">{quickInsight.body}</p>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap justify-start lg:justify-end">
                  <span className="px-3 py-2 rounded-full text-xs font-black bg-gray-900 text-white shadow-md shadow-gray-900/20">
                    {quickInsight.pill}
                  </span>
                  <span className="px-3 py-2 rounded-full text-xs font-black bg-primary-50 text-primary-800 border border-primary-100 shadow-sm">
                    {segmentName}
                  </span>
                  <button
                    type="button"
                    className="px-3 py-2 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-200 shadow-sm hover:bg-amber-100 transition-colors"
                    onClick={() => campaignCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  >
                    <Sparkles className="w-4 h-4 inline-block -mt-0.5 mr-1" />
                    Send a campaign
                  </button>
                </div>
              </div>
            </div>

            {/* Health Score + RFM breakdown */}
            {seg?.percentiles && (
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">Health Score breakdown</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className={`rounded-xl p-4 border ${healthScoreBg(healthScore)} text-center`}>
                    <p className={`text-3xl font-black tabular-nums ${healthScoreColor(healthScore)}`}>{healthScore ?? "-"}</p>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-1">Overall</p>
                  </div>
                  <div className="rounded-xl p-4 border border-gray-200 bg-gray-50 text-center">
                    <p className="text-2xl font-black text-gray-900 tabular-nums">{seg.percentiles.R}</p>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-1">Recency</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{recencyDays === null ? "No visit" : `${recencyDays}d ago`}</p>
                  </div>
                  <div className="rounded-xl p-4 border border-gray-200 bg-gray-50 text-center">
                    <p className="text-2xl font-black text-gray-900 tabular-nums">{seg.percentiles.F}</p>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-1">Frequency</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{frequency90d} visits (90d)</p>
                  </div>
                  <div className="rounded-xl p-4 border border-gray-200 bg-gray-50 text-center">
                    <p className="text-2xl font-black text-gray-900 tabular-nums">{seg.percentiles.M}</p>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mt-1">Monetary</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">₹{Math.round(monetary90d).toLocaleString()} (90d)</p>
                  </div>
                </div>
                <p className="text-[11px] text-gray-500 font-medium mt-3">
                  Percentile scores (0-100) rank this customer against your full guest base. Higher = better relative performance.
                </p>
              </div>
            )}

            <div ref={campaignCardRef}>
              <Retention mode="profile" cafe={restaurantId} pin={pin||""} member={membershipId}/><Statement member={membershipId}/>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {[
                { label: "Recency", value: recencyDays === null ? "-" : `${recencyDays}d`, hint: "Days since last paid visit." },
                { label: "Visits", value: totalVisits.toString(), hint: "Total paid visits recorded." },
                { label: "Avg bill", value: `₹${Math.round(avgBill).toLocaleString()}`, hint: "Average bill across visits." },
                { label: "Total spent", value: `₹${Math.round(totalSpent).toLocaleString()}`, hint: "Total bill amount across all visits." },
                { label: "Avg rating", value: avgRating ? `${avgRating.toFixed(1)}/5` : "-", hint: "Average overall feedback rating." },
              ].map((kpi) => (
                <div key={kpi.label} className="group relative bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-gray-400 uppercase tracking-wider">{kpi.label}</p>
                    <div className="w-7 h-7 rounded-full bg-gray-900/5 border border-black/5 flex items-center justify-center text-gray-500">
                      <Info className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl font-black text-gray-900 tracking-tight">{kpi.value}</p>
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute z-50 top-full left-0 mt-2 w-[260px]">
                    <div className="bg-white border border-gray-200 rounded-2xl shadow-[0_10px_35px_rgb(0,0,0,0.12)] p-4">
                      <p className="text-[11px] font-black text-gray-900 uppercase tracking-wider mb-1">{kpi.label}</p>
                      <p className="text-sm text-gray-600 font-medium leading-snug">{kpi.hint}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Activity + Redemptions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">Recent activity <PageHelp section="guest-activity"/></h3>
                  <span className="text-xs font-bold text-gray-400">Last {Math.min(10, (c.recentVisits ?? []).length)} visits</span>
                </div>
                <div className="space-y-2">
                  {(c.recentVisits ?? []).slice(0, 10).map((v: any) => (
                    <div key={v.id} className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/60 border border-gray-100">
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          {new Date(v.createdAt).toLocaleDateString()}
                        </p>
                        <p className="font-black text-gray-900">
                          ₹{Number(v.billAmount ?? 0).toFixed(0)}{" "}
                          <span className="text-sm font-black text-primary-600 ml-2">+{v.pointsAwarded} pts</span>
                        </p>
                      </div>
                      <span className={`text-[11px] font-black px-3 py-1 rounded-full border ${
                        v.hasFeedback ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-gray-600 border-gray-200"
                      }`}>
                        {v.hasFeedback ? "Feedback" : "No feedback"}
                      </span>
                    </div>
                  ))}
                  {(c.recentVisits ?? []).length === 0 && <p className="text-gray-500 font-medium">No paid visits yet.</p>}
                </div>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">Redemptions <PageHelp section="guest-rewards"/></h3>
                  <Gift className="w-4 h-4 text-primary-500" />
                </div>
                <div className="space-y-2">
                  {(c.redemptions ?? []).slice(0, 8).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/60 border border-gray-100">
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </p>
                        <p className="font-black text-gray-900">{r.reward?.name ?? "Reward"}</p>
                        <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                          Code: <span className="font-black">{r.code}</span>
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-black px-3 py-1 rounded-full border ${
                          r.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.status === "PENDING"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}
                  {(c.redemptions ?? []).length === 0 && <p className="text-gray-500 font-medium">No redemptions yet.</p>}
                </div>
              </div>

              {/* Owner note */}
              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-gray-900">Owner note <PageHelp section="owner-note"/></h3>
                  <Info className="w-4 h-4 text-gray-400" />
                </div>
                <textarea
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    try { localStorage.setItem(noteKey, e.target.value) } catch {}
                  }}
                  placeholder="Example: Loves spicy mayo • Allergic to nuts • Had a service issue last time"
                  className="w-full min-h-[140px] bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                />
                <p className="text-[11px] text-gray-500 font-medium mt-2">
                  Tip: this becomes a real shared CRM note once we add owner accounts.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
