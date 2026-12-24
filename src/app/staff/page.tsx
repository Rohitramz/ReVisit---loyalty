"use client"

import {Scanner} from "@/components/Passes"
import { useEffect, useState } from "react"
import { CheckCircle2, Gift, XCircle, Search, Trophy, PartyPopper } from "lucide-react"
import { ReVisitLogo } from "@/components/ReVisitLogo"
import { TIER_ICON } from "@/lib/tiers"

export default function StaffPage() {
  const [restaurantId, setRestaurantId] = useState("")
  useEffect(() => {
    if (typeof window === "undefined") return
    const rid = new URLSearchParams(window.location.search).get("restaurantId") ?? ""
    setRestaurantId(rid)
    setPhone(sessionStorage.getItem("sample_phone")||"")
    const raw=sessionStorage.getItem("pending_ticket")
    if(raw){const t=JSON.parse(raw);sessionStorage.removeItem("pending_ticket")
    if(t.kind==="offer"){setOfferCode(t.code);setActiveTab("offer")}else{setRedemptionCode(t.code);setActiveTab("redeem")}}

  }, [])
  const [activeTab, setActiveTab] = useState<"award" | "redeem" | "offer">("award")
  const [phone, setPhone] = useState("")
  const [amount, setAmount] = useState("")
  const [redemptionCode, setRedemptionCode] = useState("")
  const [offerCode, setOfferCode] = useState("")
  const [offerBillAmount, setOfferBillAmount] = useState("")
  
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [message, setMessage] = useState("")
  const [awardResult, setAwardResult] = useState<{
    pointsAwarded: number
    bonusAwarded: number
    newBalance: number
    tier: string
    tierMultiplier: number
    newLifetimePoints: number
    milestoneTrigger: { visitNumber: number; rewardName: string; redemptionCode: string } | null
  } | null>(null)

  const handleAward = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setMessage("")
    setAwardResult(null)

    try {
      const res = await fetch("/api/staff/award", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, billAmount: parseFloat(amount), restaurantId: restaurantId || undefined })
      })

      const data = await res.json()
      if (res.ok) {
        setStatus("success")
        setMessage(`Success! Awarded ${data.pointsAwarded} pts (${data.tierMultiplier}× ${data.tier} rate).`)
        setAwardResult(data)
        setPhone("")
        setAmount("")
      } else {
        setStatus("error")
        setMessage(data.error || "Failed to award points.")
      }
    } catch (err) {
      setStatus("error")
      setMessage("Network error occurred.")
    }
  }

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setMessage("")
    setAwardResult(null)

    try {
      const res = await fetch("/api/staff/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redemptionCode, restaurantId: restaurantId || undefined })
      })

      const data = await res.json()
      if (res.ok) {
        setStatus("success")
        setMessage(`${data.rewardName} redeemed · ${data.cost===0?"Free milestone, no points deducted":data.cost+" points deducted"}`)
        setRedemptionCode("")
      } else {
        setStatus("error")
        setMessage(data.error || "Invalid or used code.")
      }
    } catch (err) {
      setStatus("error")
      setMessage("Network error occurred.")
    }
  }

  const handleOfferRedeem = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setMessage("")
    setAwardResult(null)

    try {
      const res = await fetch("/api/staff/offer/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: offerCode,
          billAmount: offerBillAmount ? parseFloat(offerBillAmount) : undefined,
          restaurantId: restaurantId || undefined,
        }),
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setStatus("success")
        const bonus =
          typeof data.bonusPointsGranted === "number" && data.bonusPointsGranted > 0
            ? ` +${data.bonusPointsGranted} pts to wallet.`
            : ""
        const hint = data.staffHint ? ` ${data.staffHint}` : ""
        setMessage(`Offer applied: ${data.offerName}.${bonus}${hint}`)
        setOfferCode("")
        setOfferBillAmount("")
      } else {
        setStatus("error")
        setMessage(data.error || "Invalid or used offer code.")
      }
    } catch (err) {
      setStatus("error")
      setMessage("Network error occurred.")
    }
  }

  return (
    <div className="min-h-screen bg-primary-50 px-3 sm:px-6 pt-6 pb-24 font-sans flex items-start justify-center">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-5">
          <ReVisitLogo size="lg" showTagline={false} className="justify-center mb-2" />
          <p className="text-primary-600 font-bold text-sm tracking-wide">Staff Portal</p>
          <p className="text-gray-500 text-sm mt-1">Enter bill amounts or redeem valid rewards</p>
          {restaurantId && (
            <p className="text-[11px] font-bold text-primary-700 mt-2 bg-primary-100 inline-block px-3 py-1 rounded-full">
              Banyan Coffee · Sample
            </p>
          )}
        </div>

        <div className="card shadow-primary-500/10 border-primary-100">
          {/* Tabs */}
          <div className="flex p-1 bg-primary-100 rounded-2xl mb-8">
            <button 
              onClick={() => {setActiveTab("award"); setStatus("idle"); setMessage(""); setAwardResult(null);}}
              className={`min-w-0 flex-1 py-3 px-1 rounded-xl font-semibold transition-all text-sm sm:text-lg ${activeTab === "award" ? "bg-white text-primary-800 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
            >
              Award Points
            </button>
            <button 
              onClick={() => {setActiveTab("redeem"); setStatus("idle"); setMessage(""); setAwardResult(null);}}
              className={`min-w-0 flex-1 py-3 px-1 rounded-xl font-semibold transition-all text-sm sm:text-lg ${activeTab === "redeem" ? "bg-white text-primary-800 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
            >
              Redeem Reward
            </button>
            <button 
              onClick={() => {setActiveTab("offer"); setStatus("idle"); setMessage(""); setAwardResult(null);}}
              className={`min-w-0 flex-1 py-3 px-1 rounded-xl font-semibold transition-all text-sm sm:text-lg ${activeTab === "offer" ? "bg-white text-primary-800 shadow-sm" : "text-primary-600 hover:text-primary-800"}`}
            >
              Redeem Offer
            </button>
          </div>

          {/* ─── MILESTONE CELEBRATION BANNER ─────────────────────────────── */}
          {status === "success" && awardResult?.milestoneTrigger && (
            <div className="mb-6 p-5 bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 border-2 border-amber-300 rounded-2xl relative overflow-hidden animate-in slide-in-from-top-3 duration-500">
              <div className="absolute top-[-30px] right-[-30px] w-32 h-32 bg-amber-300 blur-3xl opacity-30" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-400/30">
                  <PartyPopper className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-amber-900 text-lg leading-tight">
                    🎉 Visit #{awardResult.milestoneTrigger.visitNumber} Milestone!
                  </h3>
                  <p className="text-amber-700 text-sm font-bold">Free reward unlocked!</p>
                </div>
              </div>
              <p className="text-amber-800 text-sm font-semibold mb-3">
                Hand the customer their free <strong>{awardResult.milestoneTrigger.rewardName}</strong> using the code below:
              </p>
              <div className="bg-white border-2 border-amber-300 rounded-xl px-6 py-3 text-center shadow-inner">
                <p className="text-3xl font-mono font-black tracking-[0.3em] text-amber-900">
                  {awardResult.milestoneTrigger.redemptionCode}
                </p>
              </div>
              <p className="text-[11px] text-amber-600 font-medium mt-2 text-center">Use the Redeem tab to complete this transaction</p>
            </div>
          )}

          {/* Status Message */}
          {status === "success" && !awardResult?.milestoneTrigger && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-3 animate-in slide-in-from-top-3 duration-300">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <p className="font-semibold text-lg">{message}</p>
            </div>
          )}
          {status === "success" && awardResult && !awardResult.milestoneTrigger && (
            <div className="mb-6 -mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Tier info */}
              <div className="bg-white border border-gray-100 rounded-2xl p-3 text-center shadow-sm">
                <p className="text-xl font-black">{TIER_ICON[awardResult.tier] ?? "🏅"}</p>
                <p className="text-xs font-black text-gray-700 mt-0.5">{awardResult.tier}</p>
                <p className="text-[10px] font-bold text-gray-400">{awardResult.tierMultiplier}× rate</p>
              </div>
              {/* Points awarded */}
              <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center shadow-sm">
                <p className="text-xl font-black text-emerald-700">+{awardResult.pointsAwarded}</p>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-wide mt-0.5">Pts Awarded</p>
              </div>
              {/* New balance */}
              <div className="bg-primary-50 border border-primary-100 rounded-2xl p-3 text-center shadow-sm">
                <p className="text-xl font-black text-primary-700">{awardResult.newBalance}</p>
                <p className="text-[10px] font-black text-primary-600 uppercase tracking-wide mt-0.5">New Balance</p>
              </div>
            </div>
          )}
          {status === "error" && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-3">
              <XCircle className="w-6 h-6 text-red-600" />
              <p className="font-semibold text-lg">{message}</p>
            </div>
          )}

          {/* Award Form */}
          {activeTab === "award" && (
            <form onSubmit={handleAward} className="space-y-6">
              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Customer Phone Number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-gray-400" />
                  </div>
                  <input 
                    type="tel" 
                    placeholder="e.g. 9876543210" 
                    required 
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field pl-12 text-lg"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Bill Amount (₹)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                    <span className="text-gray-400 font-medium text-lg">₹</span>
                  </div>
                  <input 
                    type="number" 
                    placeholder="0.00" 
                    required 
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input-field pl-10 tracking-widest text-xl font-semibold"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={status === "loading"}
                className="btn-primary w-full text-lg mt-4 shadow-primary-500/30"
              >
                {status === "loading" ? "Processing..." : "Award Points to Customer"}
              </button>
            </form>
          )}

          {/* Redeem Form */}
          {activeTab === "redeem" && (
            <form onSubmit={handleRedeem} className="space-y-6">
              <div>
                <Scanner fill={setRedemptionCode}/>
                <label htmlFor="manual-Redemption" className="block text-primary-900 font-semibold mb-2 mt-4">Or enter the reward code</label>
                <div className="relative">
                  <div className="absolute z-10 inset-y-0 left-4 flex items-center pointer-events-none">
                    <Gift className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text" 
                    placeholder="Enter code"
                    required 
                    maxLength={10}
                    id="manual-Redemption" value={redemptionCode}
                    onChange={(e) => setRedemptionCode(e.target.value.toUpperCase())}
                    className="input-field pl-12 text-center tracking-widest text-lg font-bold uppercase"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={status === "loading" || redemptionCode.length < 4}
                className="btn-primary w-full text-lg mt-4 bg-gray-900 hover:bg-black shadow-gray-900/20"
              >
                {status === "loading" ? "Verifying..." : "Verify reward"}
              </button>
            </form>
          )}

          {/* Offer Redeem Form */}
          {activeTab === "offer" && (
            <form onSubmit={handleOfferRedeem} className="space-y-6">
              <div>
                <Scanner fill={setOfferCode}/>
                <label htmlFor="manual-Offer" className="block text-primary-900 font-semibold mb-2 mt-4">Or enter the offer code</label>
                <div className="relative">
                  <div className="absolute z-10 inset-y-0 left-4 flex items-center pointer-events-none">
                    <Gift className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text" 
                    placeholder="Enter code"
                    required 
                    maxLength={10}
                    id="manual-Offer" value={offerCode}
                    onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                    className="input-field pl-12 text-center tracking-widest text-lg font-bold uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-primary-900 font-medium mb-2 pl-2">Bill Amount (₹)</label>
                <input
                  type="number"
                  placeholder="Optional (for min bill checks)"
                  min="0"
                  step="0.01"
                  value={offerBillAmount}
                  onChange={(e) => setOfferBillAmount(e.target.value)}
                  className="input-field tracking-widest text-xl font-semibold"
                />
                <p className="text-xs text-gray-500 font-medium mt-2 pl-2">Some offers require a minimum bill (MVP rule check).</p>
              </div>

              <button 
                type="submit" 
                disabled={status === "loading" || offerCode.length < 4}
                className="btn-primary w-full text-lg mt-4 bg-gray-900 hover:bg-black shadow-gray-900/20"
              >
                {status === "loading" ? "Verifying..." : "Validate & Apply Offer"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
