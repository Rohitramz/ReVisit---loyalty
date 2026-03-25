"use client"

import { useEffect, useMemo, useState } from "react"
import { X, Sparkles, Percent, IndianRupee, Gift, Coins, Zap, Calendar, Clock } from "lucide-react"
import {
  buildOfferPreviewLines,
  type CampaignEndsKind,
  type CodeValidityKind,
  type OfferRulesExtended,
} from "@/lib/voucher-offers"

export type VoucherTemplate = "PERCENT_OFF" | "FLAT_OFF" | "FREE_ITEM" | "BONUS_POINTS" | "DOUBLE_POINTS"

type Props = {
  open: boolean
  onClose: () => void
  restaurantId: string
  mode: "create" | "edit"
  initialOffer?: {
    id: string
    name: string
    description: string | null
    type: string
    value: number | null
    rulesJson: string | null
    isActive: boolean
  } | null
  onSaved: () => void
}

function parseInitial(initial: Props["initialOffer"]) {
  if (!initial) {
    return {
      template: "PERCENT_OFF" as VoucherTemplate,
      name: "",
      description: "",
      valueNum: 10,
      minBill: "",
      maxDiscountCap: "",
      codeKind: "DAYS" as CodeValidityKind,
      codeDays: 7,
      campaignEnds: "NEVER" as CampaignEndsKind,
      endDate: "",
      runDays: 7,
      maxTotal: "",
      maxPerMember: "1",
      isActive: true,
    }
  }
  let rules: OfferRulesExtended = {}
  try {
    rules = initial.rulesJson ? (JSON.parse(initial.rulesJson) as OfferRulesExtended) : {}
  } catch {
    rules = {}
  }
  const cv = rules.codeValidity
  const cg = rules.campaign
  return {
    template: initial.type as VoucherTemplate,
    name: initial.name,
    description: initial.description ?? "",
    valueNum:
      initial.value != null
        ? initial.type === "BONUS_POINTS"
          ? Math.floor(initial.value)
          : initial.type === "DOUBLE_POINTS"
            ? 2
            : initial.value
        : 10,
    minBill: rules.minBill != null ? String(rules.minBill) : "",
    maxDiscountCap: rules.maxDiscountCap != null ? String(rules.maxDiscountCap) : "",
    codeKind: (cv?.kind as CodeValidityKind) ?? "DAYS",
    codeDays: cv?.days ?? 7,
    campaignEnds: (cg?.ends as CampaignEndsKind) ?? "NEVER",
    endDate: cg?.endDate ?? "",
    runDays: cg?.runDays ?? 7,
    maxTotal: rules.maxUsesTotal != null ? String(rules.maxUsesTotal) : "",
    maxPerMember: rules.maxUsesPerMember != null ? String(rules.maxUsesPerMember) : "1",
    isActive: initial.isActive !== false,
  }
}

export function VoucherOfferBuilderModal({ open, onClose, restaurantId, mode, initialOffer, onSaved }: Props) {
  const [step, setStep] = useState<1 | 2>(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const [template, setTemplate] = useState<VoucherTemplate>("PERCENT_OFF")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [valueNum, setValueNum] = useState(10)
  const [minBill, setMinBill] = useState("")
  const [maxDiscountCap, setMaxDiscountCap] = useState("")
  const [codeKind, setCodeKind] = useState<CodeValidityKind>("DAYS")
  const [codeDays, setCodeDays] = useState(7)
  const [campaignEnds, setCampaignEnds] = useState<CampaignEndsKind>("NEVER")
  const [endDate, setEndDate] = useState("")
  const [runDays, setRunDays] = useState(7)
  const [maxTotal, setMaxTotal] = useState("")
  const [maxPerMember, setMaxPerMember] = useState("1")
  const [isActive, setIsActive] = useState(true)

  useEffect(() => {
    if (!open) return
    setError("")
    setStep(mode === "edit" ? 2 : 1)
    const p = parseInitial(initialOffer ?? null)
    setTemplate(p.template)
    setName(p.name)
    setDescription(p.description)
    setValueNum(p.valueNum)
    setMinBill(p.minBill)
    setMaxDiscountCap(p.maxDiscountCap)
    setCodeKind(p.codeKind)
    setCodeDays(p.codeDays)
    setCampaignEnds(p.campaignEnds)
    setEndDate(p.endDate)
    setRunDays(p.runDays)
    setMaxTotal(p.maxTotal)
    setMaxPerMember(p.maxPerMember)
    setIsActive(p.isActive)
  }, [open, mode, initialOffer])

  const rulesPayload = useMemo((): OfferRulesExtended => {
    const rules: OfferRulesExtended = {}
    const mb = minBill === "" ? undefined : Number(minBill)
    if (mb != null && Number.isFinite(mb) && mb > 0) rules.minBill = mb
    const mt = maxTotal === "" ? undefined : Number(maxTotal)
    if (mt != null && Number.isFinite(mt) && mt > 0) rules.maxUsesTotal = Math.floor(mt)
    const mm = maxPerMember === "" ? undefined : Number(maxPerMember)
    if (mm != null && Number.isFinite(mm) && mm > 0) rules.maxUsesPerMember = Math.floor(mm)
    if (template === "PERCENT_OFF") {
      const cap = maxDiscountCap === "" ? undefined : Number(maxDiscountCap)
      if (cap != null && Number.isFinite(cap) && cap > 0) rules.maxDiscountCap = cap
    }
    rules.codeValidity =
      codeKind === "CUSTOM_DAYS"
        ? { kind: "CUSTOM_DAYS", days: Math.min(90, Math.max(1, codeDays)) }
        : codeKind === "DAYS"
          ? { kind: "DAYS", days: codeDays }
          : { kind: codeKind }

    rules.campaign =
      campaignEnds === "AT_DATE" && endDate.match(/^\d{4}-\d{2}-\d{2}$/)
        ? { ends: "AT_DATE", endDate }
        : campaignEnds === "DAYS_FROM_PUBLISH"
          ? { ends: "DAYS_FROM_PUBLISH", runDays: Math.max(1, Math.floor(runDays)) }
          : { ends: "NEVER" }

    return rules
  }, [
    minBill,
    maxTotal,
    maxPerMember,
    template,
    maxDiscountCap,
    codeKind,
    codeDays,
    campaignEnds,
    endDate,
    runDays,
  ])

  const previewLines = useMemo(() => {
    let val: number | null = null
    if (template === "PERCENT_OFF" || template === "FLAT_OFF") val = valueNum
    else if (template === "BONUS_POINTS") val = Math.floor(valueNum)
    else if (template === "DOUBLE_POINTS") val = 2
    return buildOfferPreviewLines({ type: template, value: val, rules: rulesPayload })
  }, [template, valueNum, rulesPayload])

  const buildBody = () => {
    let value: number | null = null
    if (template === "PERCENT_OFF" || template === "FLAT_OFF") value = valueNum
    else if (template === "BONUS_POINTS") value = Math.floor(valueNum)
    else if (template === "DOUBLE_POINTS") value = 2
    return {
      name: name.trim(),
      description: description.trim() || null,
      type: template,
      value,
      rules: rulesPayload,
      isActive,
    }
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError("Please enter a name for this offer.")
      return
    }
    if (template === "PERCENT_OFF" || template === "FLAT_OFF") {
      if (!Number.isFinite(valueNum) || valueNum <= 0) {
        setError("Enter a valid discount value.")
        return
      }
    }
    if (template === "BONUS_POINTS" && (!Number.isFinite(valueNum) || valueNum <= 0)) {
      setError("Enter bonus points.")
      return
    }
    if (campaignEnds === "AT_DATE" && !endDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      setError("Pick a valid end date for the campaign.")
      return
    }

    const pin = typeof window !== "undefined" ? sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? "" : ""
    setSaving(true)
    setError("")
    try {
      const body = buildBody()
      const url =
        mode === "create"
          ? `/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`
          : `/api/dashboard/${restaurantId}/offers/${initialOffer?.id}?pin=${encodeURIComponent(pin)}`
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setError(json.error || "Could not save offer.")
        return
      }
      onSaved()
      onClose()
    } catch {
      setError("Network error.")
    } finally {
      setSaving(false)
    }
  }

  const templates: { id: VoucherTemplate; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: "PERCENT_OFF", label: "Percent off", sub: "e.g. 10% off the bill", icon: <Percent className="w-5 h-5" /> },
    { id: "FLAT_OFF", label: "Flat ₹ off", sub: "Fixed rupee discount", icon: <IndianRupee className="w-5 h-5" /> },
    { id: "FREE_ITEM", label: "Free item", sub: "Complimentary dish or drink", icon: <Gift className="w-5 h-5" /> },
    { id: "BONUS_POINTS", label: "Bonus points", sub: "Credit points at checkout", icon: <Coins className="w-5 h-5" /> },
    { id: "DOUBLE_POINTS", label: "Double points", sub: "2× earn — staff reminder", icon: <Zap className="w-5 h-5" /> },
  ]

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm" aria-label="Close" onClick={saving ? undefined : onClose} />
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[1.75rem] bg-white border border-gray-100 shadow-[0_25px_80px_rgb(0,0,0,0.18)]">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-gradient-to-r from-primary-50/80 to-white px-6 py-5 rounded-t-[1.75rem]">
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-primary-600 mb-1">Voucher offers</p>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">
              {mode === "create" ? "Create voucher" : "Edit voucher"}
            </h2>
            <p className="text-sm text-gray-500 font-medium mt-1">Customers claim a code and show it when they pay.</p>
          </div>
          <button
            type="button"
            onClick={saving ? undefined : onClose}
            className="p-2.5 rounded-xl text-gray-400 hover:bg-white hover:text-gray-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          {error && (
            <p className="text-red-600 text-sm font-bold bg-red-50 p-3 rounded-xl border border-red-100">{error}</p>
          )}

          {step === 1 && mode === "create" && (
            <div>
              <p className="text-sm font-black text-gray-900 mb-3">1. What kind of offer is this?</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTemplate(t.id)
                      setStep(2)
                    }}
                    className={`flex items-start gap-3 text-left p-4 rounded-2xl border-2 transition-all ${
                      template === t.id
                        ? "border-primary-500 bg-primary-50/60 shadow-md"
                        : "border-gray-100 bg-gray-50/50 hover:border-primary-200 hover:bg-primary-50/30"
                    }`}
                  >
                    <span className="p-2.5 rounded-xl bg-white text-primary-600 shadow-sm border border-primary-100">{t.icon}</span>
                    <span>
                      <span className="font-black text-gray-900 block">{t.label}</span>
                      <span className="text-xs text-gray-500 font-medium">{t.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(step === 2 || mode === "edit") && (
            <>
              {mode === "create" && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-sm font-bold text-primary-600 hover:text-primary-800"
                >
                  ← Change type
                </button>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-5">
                  <p className="text-sm font-black text-gray-900">2. Details</p>
                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900"
                      placeholder="Weekend 10% off"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Description (optional)</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium min-h-[72px]"
                      placeholder="Shown to customers under the title"
                    />
                  </div>

                  {(template === "PERCENT_OFF" || template === "FLAT_OFF") && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-wider">
                          {template === "PERCENT_OFF" ? "Percent" : "Rupees off"}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={valueNum}
                          onChange={(e) => setValueNum(Number(e.target.value))}
                          className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-black"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Min. bill (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={minBill}
                          onChange={(e) => setMinBill(e.target.value)}
                          className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold"
                          placeholder="0 = none"
                        />
                      </div>
                    </div>
                  )}

                  {template === "PERCENT_OFF" && (
                    <div>
                      <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Max discount cap (₹, optional)</label>
                      <input
                        type="number"
                        min={0}
                        value={maxDiscountCap}
                        onChange={(e) => setMaxDiscountCap(e.target.value)}
                        className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold"
                        placeholder="No cap"
                      />
                    </div>
                  )}

                  {template === "BONUS_POINTS" && (
                    <div>
                      <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Bonus points</label>
                      <input
                        type="number"
                        min={1}
                        value={valueNum}
                        onChange={(e) => setValueNum(Number(e.target.value))}
                        className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-black"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Total claim cap</label>
                      <input
                        type="number"
                        min={0}
                        value={maxTotal}
                        onChange={(e) => setMaxTotal(e.target.value)}
                        className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold"
                        placeholder="Unlimited"
                      />
                      <p className="text-[11px] text-gray-400 mt-1">Creates “Last N left” urgency.</p>
                    </div>
                    <div>
                      <label className="text-xs font-black text-gray-400 uppercase tracking-wider">Per customer</label>
                      <input
                        type="number"
                        min={1}
                        value={maxPerMember}
                        onChange={(e) => setMaxPerMember(e.target.value)}
                        className="mt-1.5 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4">
                    <p className="text-xs font-black text-amber-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4" /> After they claim, code is valid…
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["TODAY_EOD", "Until tonight"],
                          ["HOURS_24", "24 hours"],
                          ["DAYS", "7 days"],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setCodeKind(k)
                            if (k === "DAYS") setCodeDays(7)
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-black border transition-all ${
                            codeKind === k ? "bg-amber-600 text-white border-amber-600" : "bg-white border-amber-200 text-amber-900"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setCodeKind("CUSTOM_DAYS")}
                        className={`px-3 py-2 rounded-xl text-xs font-black border transition-all ${
                          codeKind === "CUSTOM_DAYS"
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-white border-amber-200 text-amber-900"
                        }`}
                      >
                        Custom days
                      </button>
                    </div>
                    {codeKind === "DAYS" && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {[3, 5, 7, 14].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setCodeDays(d)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all ${
                              codeDays === d
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-white border-amber-200 text-amber-900"
                            }`}
                          >
                            {d} days
                          </button>
                        ))}
                      </div>
                    )}
                    {(codeKind === "DAYS" || codeKind === "CUSTOM_DAYS") && (
                      <div className="mt-3 flex items-center gap-2">
                        <span className="text-sm font-bold text-amber-950">Custom:</span>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={codeDays}
                          onChange={(e) => setCodeDays(Number(e.target.value))}
                          className="w-20 bg-white border border-amber-200 rounded-lg px-2 py-1.5 text-sm font-black"
                        />
                        <span className="text-xs text-amber-800 font-medium">days to use code</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
                    <p className="text-xs font-black text-sky-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Calendar className="w-4 h-4" /> Campaign visibility
                    </p>
                    <select
                      value={campaignEnds}
                      onChange={(e) => setCampaignEnds(e.target.value as CampaignEndsKind)}
                      className="w-full bg-white border border-sky-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900"
                    >
                      <option value="NEVER">Until I turn it off</option>
                      <option value="AT_DATE">Ends on a specific date</option>
                      <option value="DAYS_FROM_PUBLISH">Runs N days from publish</option>
                    </select>
                    {campaignEnds === "AT_DATE" && (
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="mt-3 w-full bg-white border border-sky-200 rounded-xl px-4 py-3 text-sm font-bold"
                      />
                    )}
                    {campaignEnds === "DAYS_FROM_PUBLISH" && (
                      <div className="mt-3 flex items-center gap-2">
                        <span className="text-sm font-bold text-sky-950">Days:</span>
                        <input
                          type="number"
                          min={1}
                          value={runDays}
                          onChange={(e) => setRunDays(Number(e.target.value))}
                          className="w-20 bg-white border border-sky-200 rounded-lg px-2 py-1.5 text-sm font-black"
                        />
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300"
                    />
                    <span className="text-sm font-bold text-gray-800">Offer is live (customers can claim)</span>
                  </label>
                </div>

                <div className="lg:sticky lg:top-4 h-fit rounded-2xl border border-primary-100 bg-gradient-to-br from-primary-50 to-white p-5 shadow-inner">
                  <p className="text-xs font-black text-primary-800 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> Customer preview
                  </p>
                  <ul className="space-y-2 text-sm text-gray-700 font-medium leading-relaxed">
                    {previewLines.map((line, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-primary-500 font-black">·</span>
                        {line}
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-gray-400 mt-4 font-medium border-t border-primary-100 pt-3">
                    Times use India (IST) for “tonight” and calendar days.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="flex-1 py-3.5 rounded-xl border border-gray-200 font-bold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving}
                  className="flex-1 btn-primary rounded-xl py-3.5 font-black disabled:opacity-50"
                >
                  {saving ? "Saving…" : mode === "create" ? "Publish offer" : "Save changes"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
