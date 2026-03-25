"use client"

import { useEffect, useMemo, useState } from "react"
import {
  X,
  Megaphone,
  Copy,
  RefreshCw,
  Users,
  Radio,
  Gift,
  CalendarClock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Crosshair,
} from "lucide-react"
import { allPlaybookSegmentNames, getSegmentPlaybook } from "@/lib/segment-playbooks"

export type CampaignModalCustomer = {
  id: string
  name: string
  phone: string
  rfmSegment: string
  status: string
  tier: string
  lifetimePoints: number
}

export type SegmentCampaignExtras = {
  campaignName: string
  channel: string
  offerSummary: string
  validityWindow: string
  cta: string
}

type Props = {
  open: boolean
  onClose: () => void
  audienceLabel: string
  estimatedCount: number
  sampleCustomers: CampaignModalCustomer[]
  allSegmentNames: string[]
  currentSegmentFilter: string
}

const CHANNELS = [
  { id: "sms", label: "SMS", note: "Short, high open rates — watch character count." },
  { id: "whatsapp", label: "WhatsApp", note: "Rich text + links; align with your opt-in policy." },
  { id: "email", label: "Email", note: "Better for longer stories and receipts." },
] as const

const OBJECTIVES = [
  {
    id: "winback" as const,
    label: "Win-back",
    desc: "Bring back guests who are quiet or slipping",
    kpi: "Return visits in 7–14 days",
  },
  {
    id: "vip" as const,
    label: "VIP appreciation",
    desc: "Reward top guests and strengthen habit",
    kpi: "Repeat visits + higher ticket",
  },
  {
    id: "nudge" as const,
    label: "Visit nudge",
    desc: "Prompt a trip for promising or newly active guests",
    kpi: "Incremental visits this week",
  },
  {
    id: "custom" as const,
    label: "Custom",
    desc: "You define success — we only draft copy",
    kpi: "Track in your POS / CRM",
  },
] as const

function defaultExtras(): SegmentCampaignExtras {
  return {
    campaignName: "Spring win-back blast",
    channel: "sms",
    offerSummary: "Free dessert on your next bill (₹X cap)",
    validityWindow: "Valid 7 days from send",
    cta: "Reply YES or show this message at checkout",
  }
}

export function buildSegmentCampaignDraft(
  goal: string,
  segmentLabel: string,
  _samples: CampaignModalCustomer[],
  extras: SegmentCampaignExtras
): string {
  const seg = segmentLabel && segmentLabel !== "All filters" ? segmentLabel : "your guests"
  const offer = extras.offerSummary.trim() || "[offer details]"
  const when = extras.validityWindow.trim() || "[validity]"
  const cta = extras.cta.trim() || "[CTA]"
  const ch =
    extras.channel === "whatsapp"
      ? "WhatsApp"
      : extras.channel === "email"
        ? "Email"
        : "SMS"

  if (goal === "winback") {
    return `[${ch} — MOCK, NOT SENT]\n${extras.campaignName || "Campaign"}\nAudience: ${seg}\n\nHi {{first_name}}, we’ve missed you at [Restaurant]. ${offer}. ${when}. ${cta}\n\n— Team [Restaurant]`
  }
  if (goal === "vip") {
    return `[${ch} — MOCK, NOT SENT]\n${extras.campaignName || "Campaign"}\nAudience: ${seg}\n\nHi {{first_name}} — you’re one of our most valued guests. ${offer} as a thank-you. ${when}. ${cta}\n\n— [Restaurant]`
  }
  if (goal === "nudge") {
    return `[${ch} — MOCK, NOT SENT]\n${extras.campaignName || "Campaign"}\nAudience: ${seg}\n\nHi {{first_name}}, quick nudge from [Restaurant]: ${offer}. ${when}. ${cta}\n\nSee you soon!`
  }
  return `[${ch} — MOCK, NOT SENT]\n${extras.campaignName || "Campaign"}\nAudience: ${seg}\n\n[Your message]. Offer: ${offer}. ${when}. ${cta}\n\nTip: merge fields like {{first_name}}, {{tier}}, {{points}} when you connect a real sender.`
}

function interpolatePreview(template: string, c: CampaignModalCustomer): string {
  const first = c.name.split(/\s+/)[0] || "there"
  return template
    .replace(/\{\{first_name\}\}/g, first)
    .replace(/\[Restaurant\]/g, "[Restaurant]")
    .replace(/\{\{tier\}\}/g, c.tier || "Member")
    .replace(/\{\{points\}\}/g, String(c.lifetimePoints))
}

export function SegmentationCampaignModal({
  open,
  onClose,
  audienceLabel,
  estimatedCount,
  sampleCustomers,
  allSegmentNames,
  currentSegmentFilter,
}: Props) {
  const mergedSegments = useMemo(() => {
    const s = new Set([...allSegmentNames, ...allPlaybookSegmentNames()])
    return Array.from(s).sort((a, b) => a.localeCompare(b))
  }, [allSegmentNames])

  const [activePlaybookSegment, setActivePlaybookSegment] = useState("")
  const [goal, setGoal] = useState<string>("winback")
  const [segmentTarget, setSegmentTarget] = useState("")
  const [draft, setDraft] = useState("")
  const [extras, setExtras] = useState<SegmentCampaignExtras>(defaultExtras)

  useEffect(() => {
    if (!open) return
    const init =
      currentSegmentFilter !== "All" && mergedSegments.includes(currentSegmentFilter)
        ? currentSegmentFilter
        : mergedSegments[0] ?? "Champions"
    setActivePlaybookSegment(init)
  }, [open, currentSegmentFilter, mergedSegments])

  useEffect(() => {
    if (!open || !activePlaybookSegment) return
    const pb = getSegmentPlaybook(activePlaybookSegment)
    setGoal(pb.recommendedGoal)
    setSegmentTarget(activePlaybookSegment)
    setExtras({
      campaignName: pb.defaultCampaignName,
      channel: "sms",
      offerSummary: pb.defaultOffer,
      validityWindow: pb.defaultValidity,
      cta: pb.defaultCta,
    })
  }, [open, activePlaybookSegment])

  const segmentForDraft = segmentTarget || (currentSegmentFilter !== "All" ? currentSegmentFilter : "") || audienceLabel

  useEffect(() => {
    if (!open) return
    setDraft(buildSegmentCampaignDraft(goal, segmentForDraft, sampleCustomers, extras))
  }, [open, goal, segmentForDraft, sampleCustomers, extras])

  const playbook = useMemo(() => getSegmentPlaybook(activePlaybookSegment), [activePlaybookSegment])

  const previewBlocks = useMemo(() => {
    const base = buildSegmentCampaignDraft(goal, segmentForDraft, sampleCustomers, extras)
    return sampleCustomers.slice(0, 3).map((c) => ({
      ...c,
      text: interpolatePreview(base, c),
    }))
  }, [goal, segmentForDraft, sampleCustomers, extras])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 sm:p-6 bg-gray-900/45">
      <div className="bg-white rounded-3xl shadow-[0_24px_80px_rgb(0,0,0,0.18)] w-full max-w-5xl max-h-[92vh] overflow-hidden border border-gray-100 flex flex-col">
        <div className="shrink-0 bg-gradient-to-r from-amber-50 to-orange-50/80 border-b border-amber-100/80 px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black text-amber-950 uppercase tracking-wider">Training preview only</p>
            <p className="text-sm text-amber-900/90 font-medium mt-0.5">
              Pick a segment playbook on the left — the system fills targeting logic and a mock brief. Nothing is sent.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled
              title="AI-generated campaigns will connect to your provider — not available in this preview."
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black border border-violet-200 bg-violet-50 text-violet-800 opacity-60 cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" /> AI-generated campaign
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-amber-100/80 text-amber-950" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0">
          <aside className="w-52 sm:w-56 shrink-0 border-r border-gray-100 bg-gray-50/90 overflow-y-auto overscroll-contain">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider px-3 pt-4 pb-2">Playbooks</p>
            <nav className="px-2 pb-4 space-y-0.5">
              {mergedSegments.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setActivePlaybookSegment(name)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                    activePlaybookSegment === name
                      ? "bg-gray-900 text-white shadow-sm"
                      : "text-gray-700 hover:bg-white border border-transparent hover:border-gray-200"
                  }`}
                >
                  {name}
                </button>
              ))}
            </nav>
          </aside>

          <div className="flex-1 min-w-0 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="p-5 sm:p-6 space-y-6">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-primary-500 text-white flex items-center justify-center shadow-lg shadow-primary-500/25 shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-black text-gray-900 tracking-tight">Mock campaign for “{playbook.segment}”</h3>
                    <p className="text-sm text-gray-600 font-medium mt-1 leading-relaxed">
                      Use the system logic as a brief, tune the offer fields, then copy the draft. Table filters still define who is in{" "}
                      <span className="font-bold text-gray-800">your export / list</span>.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-primary-100 bg-primary-50/40 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-black text-primary-900 uppercase tracking-wider">
                    <BookOpen className="w-4 h-4" /> System playbook — how to market this segment
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-white/80 bg-white/80 p-4 shadow-sm">
                      <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider mb-2">Why they&apos;re in this bucket</p>
                      <ul className="space-y-2 text-sm text-gray-700 font-medium leading-snug list-disc pl-4">
                        {playbook.systemLogic.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-white/80 bg-white/80 p-4 shadow-sm">
                      <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider mb-2">Messaging principles</p>
                      <ul className="space-y-2 text-sm text-gray-700 font-medium leading-snug list-disc pl-4">
                        {playbook.marketingPrinciples.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
                    <p className="text-[10px] font-black text-amber-900 uppercase tracking-wider mb-2">Suggested offers (ideas)</p>
                    <ul className="space-y-1.5 text-sm text-amber-950/90 font-medium leading-snug list-disc pl-4">
                      {playbook.suggestedOffers.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-amber-900/80 font-medium mt-3">
                      <span className="font-black">Channel tip:</span> {playbook.channelTip}
                    </p>
                  </div>
                  <div className="flex gap-3 rounded-xl border border-gray-200 bg-gray-50/80 p-4">
                    <Crosshair className="w-5 h-5 text-gray-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider">Mock targeting (this brief)</p>
                      <p className="text-sm text-gray-800 font-medium mt-1 leading-relaxed">{playbook.mockTargeting}</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-gray-50/80 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-primary-600 shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-black text-gray-500 uppercase tracking-wider">Current table audience</p>
                      <p className="text-sm font-black text-gray-900 mt-0.5">{audienceLabel}</p>
                      <p className="text-xs text-gray-600 font-medium mt-1">~{estimatedCount.toLocaleString()} members with active filters.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 sm:border-l sm:border-gray-200 sm:pl-5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-emerald-600 shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-black text-gray-500 uppercase tracking-wider">Compliance</p>
                      <p className="text-sm text-gray-700 font-medium mt-0.5 leading-snug">
                        Consent, opt-out, and quiet hours apply in production — this is a planning UI only.
                      </p>
                    </div>
                  </div>
                </div>

                <section className="space-y-3">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white text-[11px] font-black">1</span>
                    Campaign identity
                  </p>
                  <label className="block">
                    <span className="text-xs font-bold text-gray-600">Internal campaign name</span>
                    <input
                      value={extras.campaignName}
                      onChange={(e) => setExtras((x) => ({ ...x, campaignName: e.target.value }))}
                      className="mt-1.5 w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold text-gray-900"
                    />
                  </label>
                </section>

                <section className="space-y-3">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white text-[11px] font-black">2</span>
                    Channel & objective
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {CHANNELS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setExtras((x) => ({ ...x, channel: ch.id }))}
                        className={`text-left rounded-xl border px-3 py-3 transition-all ${
                          extras.channel === ch.id
                            ? "border-primary-500 bg-primary-50 ring-2 ring-primary-500/20"
                            : "border-gray-200 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <span className="flex items-center gap-2 text-xs font-black text-gray-900">
                          <Radio className="w-3.5 h-3.5 text-primary-600" />
                          {ch.label}
                        </span>
                        <p className="text-[10px] text-gray-500 font-medium mt-1 leading-snug">{ch.note}</p>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OBJECTIVES.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setGoal(o.id)}
                        className={`text-left rounded-xl border px-3 py-3 transition-all ${
                          goal === o.id
                            ? "border-primary-500 bg-primary-50 ring-2 ring-primary-500/20"
                            : "border-gray-200 bg-white hover:bg-gray-50"
                        }`}
                      >
                        <p className="text-xs font-black text-gray-900">{o.label}</p>
                        <p className="text-[10px] text-gray-600 font-medium mt-1">{o.desc}</p>
                        <p className="text-[10px] text-primary-700 font-bold mt-2">Typical KPI: {o.kpi}</p>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white text-[11px] font-black">3</span>
                    Offer & mechanics
                  </p>
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4">
                    <label className="block">
                      <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5" /> Offer (plain language)
                      </span>
                      <input
                        value={extras.offerSummary}
                        onChange={(e) => setExtras((x) => ({ ...x, offerSummary: e.target.value }))}
                        className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-900"
                      />
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                          <CalendarClock className="w-3.5 h-3.5" /> Validity window
                        </span>
                        <input
                          value={extras.validityWindow}
                          onChange={(e) => setExtras((x) => ({ ...x, validityWindow: e.target.value }))}
                          className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-900"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                          <MessageSquareText className="w-3.5 h-3.5" /> Call to action
                        </span>
                        <input
                          value={extras.cta}
                          onChange={(e) => setExtras((x) => ({ ...x, cta: e.target.value }))}
                          className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-900"
                        />
                      </label>
                    </div>
                  </div>
                </section>

                <section className="space-y-3">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white text-[11px] font-black">4</span>
                    Message body
                  </p>
                  <div className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Editable draft</p>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(buildSegmentCampaignDraft(goal, segmentTarget || segmentForDraft, sampleCustomers, extras))
                        }
                        className="text-xs font-bold text-primary-600 flex items-center gap-1 hover:text-primary-800"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Reset from fields
                      </button>
                    </div>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="w-full min-h-[140px] bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-medium text-gray-900 leading-relaxed"
                    />
                    <p className="text-[11px] text-gray-500 mt-2">
                      Preview substitutes <code className="text-gray-700 font-bold">{"{{first_name}}"}</code>,{" "}
                      <code className="text-gray-700 font-bold">{"{{tier}}"}</code>,{" "}
                      <code className="text-gray-700 font-bold">{"{{points}}"}</code>.
                    </p>
                  </div>
                </section>

                <section className="space-y-3">
                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Send preview (sample rows)</p>
                  <div className="space-y-2">
                    {previewBlocks.length === 0 ? (
                      <p className="text-sm text-gray-500 font-medium">No sample rows — widen filters to load customers.</p>
                    ) : (
                      previewBlocks.map((p) => (
                        <div key={p.id} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <p className="text-xs font-black text-gray-900">{p.name}</p>
                            <span className="text-[10px] font-bold text-gray-500">{p.rfmSegment}</span>
                            <span className="text-[10px] font-bold text-gray-400">· {p.tier}</span>
                          </div>
                          <pre className="text-xs text-gray-800 font-medium whitespace-pre-wrap leading-relaxed font-sans">{p.text}</pre>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>

            <div className="shrink-0 border-t border-gray-100 bg-white px-5 py-3 flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-black border border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(draft)
                  } catch {}
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black bg-gray-900 text-white hover:bg-gray-800"
              >
                <Copy className="w-4 h-4" /> Copy full draft
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
