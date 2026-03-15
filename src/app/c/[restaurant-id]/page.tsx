"use client"

import { useEffect, useState, use, useRef } from "react"
import { useRouter } from "next/navigation"
import { Gift, Star, CheckCircle2, ChevronLeft, Ticket, BellRing, History as HistoryIcon, Clock, UtensilsCrossed, FileText, ChevronRight, Phone, MapPin, Tag, Stamp } from "lucide-react"
import { ReVisitLogo } from "@/components/ReVisitLogo"
import { getCurrentTier, getNextTier, TIER_ICON } from "@/lib/tiers"

export default function TabbedWalletPage({ params }: { params: Promise<{ "restaurant-id": string }> }) {
  const router = useRouter()
  const unwrappedParams = use(params)
  const restaurantId = unwrappedParams["restaurant-id"]
  
  const [data, setData] = useState<any>(null)
  const [historyDocs, setHistoryDocs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCode, setActiveCode] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"wallet" | "menu" | "history">("wallet")
  
  // Feedback State Logic
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)
  const [feedbackSent, setFeedbackSent] = useState(false)
  const [activeTxData, setActiveTxData] = useState<string | null>(null)
  const [showEarnInfo, setShowEarnInfo] = useState(false)
  const [showTierInfo, setShowTierInfo] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const prevPointsRef = useRef<number | null>(null)
  const ignoreNextTriggerRef = useRef(false)

  // Multi-step feedback state
  const [feedbackStep, setFeedbackStep] = useState<1 | 2 | 3>(1)
  const [ratings, setRatings] = useState({ food: 0, service: 0, ambience: 0, value: 0 })
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([])

  const FEEDBACK_CRITERIA: { key: keyof typeof ratings; label: string; emoji: string }[] = [
    { key: "food",     label: "Food Quality",  emoji: "🍽" },
    { key: "service",  label: "Service",       emoji: "🤝" },
    { key: "ambience", label: "Ambience",      emoji: "✨" },
    { key: "value",    label: "Value for Money", emoji: "💰" },
  ]

  const allRated = Object.values(ratings).every(v => v > 0)

  const fetchWalletContent = async () => {
    if (typeof window === "undefined" || !restaurantId) return;
    const userId = localStorage.getItem("loyalty_user_id")
    if (!userId) {
      router.push("/c/login")
      return
    }

    try {
      const [walletRes, historyRes] = await Promise.all([
          fetch(`/api/customer/wallet?userId=${userId}&restaurantId=${restaurantId}`),
          fetch(`/api/customer/history?userId=${userId}&restaurantId=${restaurantId}`)
      ])
      
      const json = await walletRes.json()
      const histJson = await historyRes.json()
      
      if (json.success) {
        const currentPoints = json.membership?.pointsBalance || 0
        if (prevPointsRef.current !== null && currentPoints > prevPointsRef.current) {
          const earned = currentPoints - prevPointsRef.current
          if (ignoreNextTriggerRef.current) {
              ignoreNextTriggerRef.current = false;
          } else {
              setToastMessage(`🎉 Amazing! You just earned +${earned} points!`)
              setTimeout(() => setToastMessage(null), 5000)
          }
        }
        prevPointsRef.current = currentPoints
        setData(json)
      }
      
      if (histJson.success) {
          setHistoryDocs(histJson.history || [])
      }
      
      setLoading(false)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    fetchWalletContent()
    const interval = setInterval(fetchWalletContent, 3000)
    return () => clearInterval(interval)
  }, [restaurantId, feedbackSent])

  const handleRedeem = async (rewardId: string) => {
    const userId = localStorage.getItem("loyalty_user_id")
    setIsGenerating(true)

    try {
      const res = await fetch("/api/customer/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, rewardId })
      })
      const respData = await res.json()
      if (res.ok) {
        setActiveCode(respData.redemptionCode)
      } else {
        setToastMessage(`Error: ${respData.error}`)
        setTimeout(() => setToastMessage(null), 3000)
      }
    } catch {
      setToastMessage("Network error.")
      setTimeout(() => setToastMessage(null), 3000)
    } finally {
      setIsGenerating(false)
    }
  }

  const triggerFeedback = (transactionId: string) => {
      setActiveTxData(transactionId)
      setRatings({ food: 0, service: 0, ambience: 0, value: 0 })
      setSelectedDishIds([])
      setFeedbackStep(1)
      setFeedbackSent(false)
      setShowFeedbackModal(true)
  }

  const toggleDishSelection = (id: string) => {
    setSelectedDishIds(prev =>
      prev.includes(id)
        ? prev.filter(d => d !== id)
        : prev.length < 3 ? [...prev, id] : prev
    )
  }

  const submitFeedback = async () => {
    const userId = localStorage.getItem("loyalty_user_id")
    if (!allRated || !activeTxData) return;
    
    try {
      ignoreNextTriggerRef.current = true;
      const res = await fetch("/api/customer/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
            userId, 
            restaurantId, 
            ratings,
            transactionId: activeTxData,
            favoriteDishIds: selectedDishIds
        })
      })
      if (res.ok) {
        setFeedbackStep(3)
        setFeedbackSent(true)
        setToastMessage("Thanks! +10 points added to your wallet.")
        setTimeout(() => setToastMessage(null), 4000)
        setTimeout(() => {
            setShowFeedbackModal(false)
            fetchWalletContent()
        }, 2000)
      }
    } catch (e) {}
  }

  if (loading) return <div className="min-h-screen texture-bg flex items-center justify-center"><div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin"></div></div>
  if (!data || !data.membership) return <div className="min-h-screen texture-bg flex items-center justify-center p-6 text-center"><div className="glass-card p-6">Error loading wallet. Are you sure you joined this restaurant?</div></div>

  const points = data.membership?.pointsBalance || 0
  const rule = data.restaurant ? `Earn ${data.restaurant.pointsPerCurrencyUnit} Points for every ₹${data.restaurant.currencyUnit} spent` : ""

  // ─── TIER helpers (client-side) ───────────────────────────────────────────
  const tierInfo = data.tierInfo
  const currentTier = tierInfo?.currentTier
  const nextTier = tierInfo?.nextTier
  const lifetimePoints = tierInfo?.lifetimePoints ?? 0
  const pointsToNextTier = tierInfo?.pointsToNextTier ?? 0

  // ─── MILESTONE helpers ────────────────────────────────────────────────────
  const milestoneInfo = data.milestoneInfo

  const renderCategorizedMenu = () => {
      const grouped = data.menuItems.reduce((acc: any, item: any) => {
         const cat = item.category || 'Other'
         if (!acc[cat]) acc[cat] = []
         acc[cat].push(item)
         return acc
      }, {})

      return Object.entries(grouped).map(([category, items]: [string, any]) => (
          <div key={category} className="mb-8">
              <h3 className="text-xl font-black text-gray-900 mb-4 tracking-tight sticky top-20 z-10 bg-white/50 backdrop-blur-md py-2 border-b border-white mix-blend-multiply">{category}</h3>
              <div className="grid grid-cols-2 gap-3">
                  {items.map((item: any) => (
                      <div key={item.id} className="glass-card p-0 flex flex-col overflow-hidden shadow-sm border border-white/60">
                          <div className="h-28 w-full relative bg-gray-100/50">
                              {item.imageUrl ? (
                                  <img src={item.imageUrl} className="w-full h-full object-cover" alt={item.name} />
                              ) : (
                                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                                      <UtensilsCrossed className="w-6 h-6" />
                                  </div>
                              )}
                          </div>
                          <div className="p-3 bg-white/70 flex-1 flex flex-col justify-between backdrop-blur-sm">
                              <div>
                                  <h4 className="font-bold text-gray-900 text-sm leading-tight mb-0.5">{item.name}</h4>
                                  <p className="text-[10px] text-gray-500 font-medium line-clamp-2 leading-tight">{item.description}</p>
                              </div>
                              <p className="font-black text-primary-600 mt-2 text-sm">₹{item.price}</p>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      ))
  }

  if (activeCode) {
    return (
      <div className="min-h-screen texture-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="glass-card p-10 w-full max-w-sm animate-enter">
          <Ticket className="w-16 h-16 text-primary-600 mx-auto mb-6 drop-shadow-md" />
          <h2 className="text-2xl font-bold mb-2 text-gray-900">Show to Cashier</h2>
          <p className="text-gray-600 mb-8 text-sm font-medium">Your points will be safely deducted once the staff validates this PIN.</p>
          
          <div className="bg-white/50 rounded-2xl p-6 mb-8 border border-white shadow-inner">
            <p className="text-4xl font-mono tracking-[0.3em] font-black text-primary-950">{activeCode}</p>
          </div>
          
          <button onClick={() => setActiveCode(null)} className="w-full btn-secondary text-lg">Close Code</button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen texture-bg text-gray-900 pb-24 font-sans relative overflow-x-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-5 duration-500 w-[90%] max-w-sm">
          <div className="glass-card !rounded-full !bg-white/90 px-6 py-4 flex items-center gap-4 bg-gradient-to-r from-primary-50 to-white shadow-lg overflow-hidden border border-primary-100">
             <div className="absolute top-0 right-[-10px] w-20 h-20 bg-primary-200 blur-xl opacity-30"></div>
             <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center shrink-0 z-10 border border-primary-200">
               <BellRing className="w-4 h-4 text-primary-600" />
             </div>
             <p className="font-bold text-sm text-primary-950 z-10">{toastMessage}</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white/60 backdrop-blur-xl border-b border-white shadow-sm sticky top-0 z-40">
        <div className="px-5 pt-10 pb-4">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => router.push("/c/home")} className="flex items-center text-primary-600 hover:text-primary-800 text-sm font-black tracking-wide transition-colors bg-primary-50/50 w-max px-3 py-1.5 rounded-full border border-primary-100 hover:shadow-sm">
              <ChevronLeft className="w-4 h-4 mr-1" /> Home
            </button>
            <ReVisitLogo size="sm" />
          </div>
          
          <div className="flex bg-gray-900/5 backdrop-blur-md rounded-2xl p-1.5 w-full max-w-sm border border-black/5 shadow-inner">
             {[
                { id: "wallet", icon: Gift, label: "Overview" },
                { id: "menu", icon: UtensilsCrossed, label: "Menu" },
                { id: "history", icon: FileText, label: "Visits" }
             ].map(tab => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                   <button 
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`flex-1 flex justify-center items-center py-2.5 rounded-xl text-xs font-bold transition-all duration-300 ${isActive ? 'bg-white text-gray-900 shadow-sm border border-white scale-100' : 'text-gray-500 hover:text-gray-900 scale-95 opacity-80'}`}
                   >
                      <Icon className={`w-3.5 h-3.5 mr-1.5 ${isActive ? 'text-primary-500' : ''}`} /> {tab.label}
                   </button>
                )
             })}
          </div>
        </div>
      </div>

      <div className="px-6 pt-6 relative z-10 animate-enter">
          <h1 className="text-4xl font-extrabold tracking-tight mb-2 text-gray-900 drop-shadow-sm leading-none py-1">
             {data.restaurant?.name}
          </h1>
          <p className="text-xs font-bold text-gray-600 bg-white/70 backdrop-blur-md border border-white shadow-sm inline-block px-3 py-1.5 rounded-[10px] uppercase tracking-wide mb-4">
              {rule}
          </p>

          {/* Restaurant Info Strip */}
          <div className="flex flex-wrap gap-2 mb-4">
            {data.restaurant?.category && (
              <div className="flex items-center gap-1.5 bg-white/70 border border-white backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold text-primary-700 shadow-sm">
                <Tag className="w-3 h-3" />
                {data.restaurant.category}
              </div>
            )}
            {data.restaurant?.address && (
              <div className="flex items-center gap-1.5 bg-white/70 border border-white backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold text-gray-600 shadow-sm">
                <MapPin className="w-3 h-3 text-primary-400" />
                {data.restaurant.address}
              </div>
            )}
            {data.restaurant?.phone && (
              <a href={`tel:${data.restaurant.phone}`} className="flex items-center gap-1.5 bg-white/70 border border-white backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold text-gray-600 shadow-sm hover:border-primary-200 transition-colors">
                <Phone className="w-3 h-3 text-primary-400" />
                {data.restaurant.phone}
              </a>
            )}
          </div>

          {/* ─── TIER BADGE & PROGRESS ──────────────────────────────────────── (Moved to Hero Card) */}

          {/* ─── MILESTONE STAMP CARD ───────────────────────────────────────── */}
          {milestoneInfo && milestoneInfo.milestoneEvery > 0 && (
            <div className="mb-4 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 shadow-sm relative overflow-hidden">
              <div className="absolute top-[-20px] right-[-20px] w-24 h-24 bg-amber-300 blur-2xl opacity-20" />
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Stamp className="w-4 h-4 text-amber-600" />
                  <h4 className="font-black text-amber-900 text-sm">Visit Stamp Card</h4>
                </div>
                <span className="text-[10px] font-black text-amber-700 bg-amber-100 px-2 py-1 rounded-full border border-amber-200">
                  🎁 Every {milestoneInfo.milestoneEvery}th visit
                </span>
              </div>
              
              {/* Stamp dots */}
              <div className="flex flex-wrap gap-1.5 mb-2">
                {Array.from({ length: milestoneInfo.milestoneEvery }).map((_, i) => {
                  const visitPos = i + 1
                  const currentSlotVisits = milestoneInfo.currentVisitCount % milestoneInfo.milestoneEvery
                  const fullCycles = Math.floor(milestoneInfo.currentVisitCount / milestoneInfo.milestoneEvery)
                  const isFilled = fullCycles > 0 
                    ? (currentSlotVisits === 0 || visitPos <= currentSlotVisits)
                    : visitPos <= currentSlotVisits
                  const isMilestoneSlot = visitPos === milestoneInfo.milestoneEvery

                  return (
                    <div
                      key={i}
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black transition-all border-2 ${
                        isMilestoneSlot
                          ? isFilled
                            ? 'bg-amber-500 border-amber-600 text-white shadow-md shadow-amber-400/40'
                            : 'bg-amber-100 border-amber-400 text-amber-500 border-dashed'
                          : isFilled
                            ? 'bg-amber-400 border-amber-500 text-white'
                            : 'bg-white/60 border-amber-200 text-amber-300'
                      }`}
                    >
                      {isMilestoneSlot ? '🎁' : '✓'}
                    </div>
                  )
                })}
              </div>

              {milestoneInfo.currentVisitCount > 0 ? (
                milestoneInfo.nextMilestoneIn === 0 ? (
                  <p className="text-xs font-black text-amber-800">🎉 Milestone hit! Check your Rewards tab for your free item.</p>
                ) : (
                  <p className="text-xs font-bold text-amber-700">
                    <span className="font-black text-amber-900">{milestoneInfo.nextMilestoneIn}</span> more visit{milestoneInfo.nextMilestoneIn !== 1 ? 's' : ''} for a free <span className="font-black">{milestoneInfo.milestoneRewardName ?? 'item'}</span>!
                  </p>
                )
              ) : (
                <p className="text-xs font-bold text-amber-700">Earn your first stamp on your next visit!</p>
              )}

              {/* Pending milestone codes */}
              {milestoneInfo.pendingMilestoneCodes?.length > 0 && (
                <div className="mt-3 pt-3 border-t border-amber-200">
                  {milestoneInfo.pendingMilestoneCodes.map((code: string) => (
                    <div key={code} className="flex items-center justify-between bg-amber-100 px-3 py-2 rounded-xl border border-amber-300">
                      <span className="text-xs font-bold text-amber-800">🎁 Free {milestoneInfo.milestoneRewardName} ready!</span>
                      <button
                        onClick={() => setActiveCode(code)}
                        className="text-[11px] font-black text-amber-900 bg-white px-3 py-1 rounded-lg border border-amber-300 shadow-sm hover:shadow-md active:scale-95 transition-all"
                      >
                        Show Code
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "wallet" && data.expiringPoints > 0 && (
             <div className="mt-2 mb-2 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 flex flex-col shadow-sm relative overflow-hidden">
                <div className="absolute top-[-20px] right-[-20px] w-24 h-24 bg-amber-200 blur-2xl opacity-40"></div>
                <div className="flex items-center gap-2 mb-1.5">
                   <Clock className="w-4 h-4 text-amber-500" />
                   <h4 className="font-extrabold text-amber-900 text-sm tracking-tight">Expiring Soon</h4>
                </div>
                <p className="text-xs text-amber-700 font-medium leading-tight z-10">
                   You have <strong className="font-black text-amber-900 text-sm">{data.expiringPoints} Points</strong> that will expire by {new Date(data.expiringDate).toLocaleDateString()}. Claim a reward now!
                </p>
             </div>
          )}
      </div>

      <div className="px-6 pt-4">
          {activeTab === "wallet" && (
             <div className="animate-in slide-in-from-bottom-4 duration-300">
                
                {/* 3a. New Points Hero Card (Inspired by Ref 2) */}
                <div className="bg-white rounded-[2rem] p-6 mb-6 shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-gray-100 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-40 h-40 bg-primary-100 rounded-full blur-[60px] opacity-40 pointer-events-none -mr-10 -mt-10"></div>
                    
                    {/* Tier Badge */}
                    {currentTier && (
                       <div className="flex items-center justify-between mb-4">
                          <button 
                             onClick={() => setShowTierInfo(true)}
                             className="flex items-center gap-1.5 px-3 py-1.5 rounded-full shadow-sm text-sm font-bold transition-transform active:scale-95 bg-white hover:bg-gray-50"
                             style={{
                               color: currentTier.color === '#64748b' ? '#334155' : currentTier.color,
                               borderColor: `${currentTier.color}30`,
                               borderWidth: '1px'
                             }}
                          >
                             {TIER_ICON[currentTier.name] ?? "🏅"} {currentTier.name} Member
                             <ChevronRight className="w-3 h-3 ml-1" />
                          </button>
                          <span className="text-[10px] font-bold text-primary-600/80 uppercase tracking-widest">{rule}</span>
                       </div>
                    )}

                    {/* Name & Points */}
                    <div className="mb-5 relative z-10">
                       <p className="text-gray-500 font-bold text-sm mb-1">{data.membership?.user?.name || "Member"}</p>
                       <div className="flex items-baseline gap-2">
                          <h2 className="text-6xl font-black text-gray-900 tracking-tighter leading-none">
                             {points.toLocaleString()}
                          </h2>
                          <span className="text-xl font-bold text-gray-500">pts</span>
                       </div>
                    </div>

                    {/* Progress Bar */}
                    {nextTier ? (
                       <div className="mb-6">
                           <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden mb-2">
                             <div
                               className="h-full rounded-full transition-all duration-1000 ease-out shadow-sm"
                               style={{ 
                                  width: `${Math.max(5, Math.min(100, ((lifetimePoints - currentTier?.minPoints) / (nextTier.minPoints - currentTier?.minPoints)) * 100))}%`,
                                  backgroundColor: currentTier?.color || '#a855f7'
                               }}
                             />
                           </div>
                           <p className="text-xs font-bold text-gray-500 flex justify-between">
                              <span><span className="text-gray-900">{pointsToNextTier.toLocaleString()}</span> points to <strong style={{color: nextTier.color}}>{nextTier.name}</strong></span>
                              <span>{nextTier.multiplier}× Multiplier</span>
                           </p>
                       </div>
                    ) : (
                       <div className="mb-6 bg-primary-50 px-4 py-2 rounded-xl border border-primary-100 mb-6">
                          <p className="text-xs font-black text-primary-700">💎 You're at the highest tier! Max multiplier active.</p>
                       </div>
                    )}

                    {/* 3b. Two CTAs */}
                    <div className="flex gap-3 pb-2 z-10 relative">
                       <button 
                           onClick={() => setShowEarnInfo(true)}
                           className="flex-1 flex items-center justify-center py-3.5 px-4 rounded-full border-2 border-gray-100 text-gray-700 font-bold text-sm bg-white hover:bg-gray-50 transition-colors shadow-sm active:scale-95 whitespace-nowrap"
                       >
                           How to Earn
                       </button>
                       <button 
                           onClick={() => document.getElementById('rewards-list')?.scrollIntoView({ behavior: 'smooth' })}
                           className="flex-1 flex items-center justify-center py-3.5 px-4 rounded-full bg-primary-600 text-white font-bold text-sm hover:bg-primary-700 transition-colors shadow-md shadow-primary-500/20 active:scale-95 whitespace-nowrap"
                       >
                           Redeem Rewards
                       </button>
                    </div>
                </div>

                {/* Modals for Earn Info and Tier Info */}
                {showEarnInfo && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-[2rem] p-6 w-full max-w-sm shadow-xl relative animate-in zoom-in-95 duration-200">
                       <button onClick={() => setShowEarnInfo(false)} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors">✕</button>
                       <h3 className="text-xl font-black text-gray-900 mb-2">How to Earn</h3>
                       <p className="text-gray-600 text-sm mb-6 leading-relaxed">It's simple to rack up points and unlock rewards!</p>
                       
                       <ul className="space-y-4 mb-6">
                         <li className="flex items-start gap-3">
                           <div className="w-8 h-8 rounded-full bg-primary-50 text-primary-500 flex items-center justify-center shrink-0">☕</div>
                           <div>
                             <p className="font-bold text-gray-900 text-sm">Pay your bill</p>
                             <p className="text-xs text-gray-500 mt-0.5">Simply show your phone or give your number when paying. You earn {data.restaurant.pointsPerCurrencyUnit} points for every ₹{data.restaurant.currencyUnit} spent.</p>
                           </div>
                         </li>
                         {data.restaurant.welcomeBonus > 0 && (
                           <li className="flex items-start gap-3">
                             <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">✨</div>
                             <div>
                               <p className="font-bold text-gray-900 text-sm">Welcome Bonus</p>
                               <p className="text-xs text-gray-500 mt-0.5">You received {data.restaurant.welcomeBonus} bonus points just for joining this program!</p>
                             </div>
                           </li>
                         )}
                         <li className="flex items-start gap-3">
                           <div className="w-8 h-8 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center shrink-0">⭐</div>
                           <div>
                             <p className="font-bold text-gray-900 text-sm">Rate your visits</p>
                             <p className="text-xs text-gray-500 mt-0.5">Leave feedback on your past visits via the Visits tab to earn 10 bonus points.</p>
                           </div>
                         </li>
                       </ul>
                       <button onClick={() => setShowEarnInfo(false)} className="w-full btn-primary py-3">Got it!</button>
                    </div>
                  </div>
                )}

                {showTierInfo && tierInfo && (
                  <div className="fixed inset-0 z-50 flex flex-col justify-end p-0 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-t-[2rem] p-6 w-full shadow-2xl relative animate-in slide-in-from-bottom-10 duration-300 max-h-[85vh] overflow-y-auto">
                       <button onClick={() => setShowTierInfo(false)} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors">✕</button>
                       <h3 className="text-2xl font-black text-gray-900 mb-1">Membership Tiers</h3>
                       <p className="text-gray-500 text-sm mb-6">Earn more lifetime points to unlock better earning rates.</p>
                       
                       <div className="space-y-3 mb-8">
                         {tierInfo.tiers.map((t: any, idx: number) => {
                             const isCurrent = currentTier?.name === t.name;
                             return (
                                <div key={t.name} className={`p-4 rounded-2xl border-2 transition-all ${isCurrent ? 'border-primary-400 bg-primary-50/50 shadow-sm' : 'border-gray-100 bg-white'}`}>
                                   <div className="flex items-center justify-between mb-2">
                                     <div className="flex items-center gap-2">
                                       <span className={`text-xs font-black px-2.5 py-1 rounded-full ${t.color} ${t.textColor} shadow-sm`}>
                                         {TIER_ICON[t.name] ?? "🏅"} {t.name}
                                       </span>
                                       {isCurrent && <span className="text-[10px] font-bold text-primary-600 uppercase tracking-wider">Current Tier</span>}
                                     </div>
                                     <p className="font-bold text-gray-900 text-sm">{t.multiplier}× Earnings</p>
                                   </div>
                                   <p className="text-xs text-gray-500">
                                     {idx === 0 ? "Entry level tier." : `Unlocks at ${t.minPoints.toLocaleString()} lifetime points.`}
                                   </p>
                                </div>
                             )
                         })}
                       </div>
                       
                       <button onClick={() => setShowTierInfo(false)} className="w-full btn-primary py-3">Close</button>
                    </div>
                  </div>
                )}

                {/* 3c. Recent Points Activity */}
                {historyDocs && historyDocs.length > 0 && (
                   <div className="mb-8">
                       <div className="flex items-end justify-between px-2 mb-4">
                          <h3 className="text-lg font-bold text-gray-900 tracking-tight">Recent points gained</h3>
                          <button 
                              onClick={() => setActiveTab("history")}
                              className="text-sm font-bold text-orange-600 hover:text-orange-700"
                          >
                              See all
                          </button>
                       </div>
                       <div className="bg-white/60 backdrop-blur-md rounded-[2rem] p-4 shadow-sm border border-white">
                           {historyDocs.slice(0, 3).map((tx, idx) => (
                              <div key={tx.id} className={`flex items-center justify-between py-3 ${idx !== 0 ? 'border-t border-gray-100/50' : ''}`}>
                                  <div className="flex items-center gap-3">
                                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-sm border ${tx.type === 'BONUS' ? 'bg-amber-100/50 border-amber-200' : 'bg-primary-100/50 border-primary-200'}`}>
                                          {tx.type === 'BONUS' ? '🎉' : '☕'}
                                      </div>
                                      <div>
                                          <p className="font-extrabold text-gray-900 text-sm">{tx.type === 'BONUS' ? 'Feedback Bonus' : 'Coffee Purchase'}</p>
                                          <p className="text-[10px] font-bold text-gray-400 mt-0.5">{new Date(tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                                      </div>
                                  </div>
                                  <div className="bg-orange-50 px-3 py-1 rounded-full border border-orange-100/50 flex items-center shadow-sm">
                                      <span className="text-orange-500 text-[10px] mr-1">🪙</span>
                                      <span className="font-bold text-orange-600 text-sm">+{tx.pointsAwarded} pts</span>
                                  </div>
                              </div>
                           ))}
                       </div>
                   </div>
                )}

                {/* Rewards List */}
                <h3 id="rewards-list" className="text-xl font-extrabold mb-5 text-gray-900 tracking-tight flex items-center px-1">
                   Promotions and discounts
                </h3>
                <div className="space-y-4 mb-4">
                  {data.rewards.map((reward: any) => {
                    const canAfford = points >= reward.pointsCost
                    return (
                      <div key={reward.id} className={`p-5 rounded-[1.5rem] transition-all flex items-center justify-between border shadow-sm backdrop-blur-md ${canAfford ? 'border-white bg-white/90 hover:shadow-md hover:border-primary-100 transform hover:-translate-y-0.5' : 'border-white/30 bg-white/40 opacity-70 grayscale-[0.3]'}`}>
                         <div className="flex-1 pr-4">
                            <h4 className="font-extrabold text-lg text-gray-900 leading-tight mb-1">{reward.name}</h4>
                            <p className="text-xs text-gray-500 mt-0.5 font-medium leading-tight">{reward.description}</p>
                         </div>
                         <div className="text-right shrink-0 flex flex-col items-end">
                            <p className={`font-black text-2xl flex flex-col items-end leading-none tracking-tight ${canAfford ? 'text-primary-600' : 'text-gray-500'}`}>
                                {reward.pointsCost} <span className="text-[9px] tracking-[0.15em] font-extrabold uppercase opacity-80 mt-1">Points</span>
                            </p>
                            {canAfford && (
                              <button 
                                 onClick={() => handleRedeem(reward.id)}
                                 disabled={isGenerating}
                                 className="mt-3 text-[11px] font-bold bg-gray-900 text-white shadow-md shadow-gray-900/20 px-4 py-2 rounded-lg hover:bg-black active:scale-95 transition-all w-full tracking-wide"
                              >
                                 Claim
                              </button>
                            )}
                         </div>
                      </div>
                    )
                  })}
                </div>
             </div>
          )}

          {activeTab === "menu" && (
             <div className="animate-in slide-in-from-right-4 duration-300 pb-10">
                {data.menuItems && data.menuItems.length > 0 ? (
                    renderCategorizedMenu()
                ) : (
                    <div className="text-center py-20 bg-white/40 rounded-3xl border border-white/50">
                        <UtensilsCrossed className="w-12 h-12 text-primary-200 mx-auto mb-3" />
                        <p className="text-gray-500 font-bold">Menu is being updated.</p>
                    </div>
                )}
             </div>
          )}

          {activeTab === "history" && (
             <div className="animate-in slide-in-from-right-4 duration-300 pb-10">
                <div className="glass-card bg-primary-600 text-white p-6 rounded-[2rem] shadow-lg shadow-primary-600/30 mb-8 border border-primary-500 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-full blur-[60px] opacity-20 pointer-events-none"></div>
                    <Star className="w-8 h-8 text-primary-200 mb-3" />
                    <h3 className="text-xl font-black mb-1">Rate Your Visits</h3>
                    <p className="text-primary-100 text-sm font-medium leading-snug">Help us improve by selecting your favorite dish from past visits. Earn <strong className="text-white">+10 Points</strong> for every feedback submitted!</p>
                </div>

                <div className="space-y-4">
                    {historyDocs.length === 0 ? (
                        <div className="text-center py-16 bg-white/40 border-dashed border-2 border-white/60 rounded-[2rem]">
                            <HistoryIcon className="w-12 h-12 text-primary-200 mx-auto mb-3" />
                            <h4 className="font-bold text-gray-600">No Past Visits</h4>
                            <p className="text-xs text-gray-500 mt-1">Visit us and pay a bill to start earning!</p>
                        </div>
                    ) : (
                        historyDocs.map((tx) => (
                            <div key={tx.id} className="bg-white/70 backdrop-blur-md rounded-[1.5rem] border border-white shadow-sm overflow-hidden group hover:shadow-md transition-shadow">
                                <div className="p-4 flex items-center justify-between border-b border-gray-100">
                                    <div>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{new Date(tx.createdAt).toLocaleDateString()}</p>
                                        <p className="font-black text-gray-900 text-lg">
                                          Bill Paid
                                          {tx.visitNumber && <span className="text-[11px] font-bold text-gray-400 ml-2">Visit #{tx.visitNumber}</span>}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-emerald-600 text-lg bg-emerald-50 px-3 py-1 rounded-xl">+{tx.pointsAwarded} pts</p>
                                    </div>
                                </div>
                                
                                <div className="p-4 bg-gray-50/50">
                                    {tx.hasFeedback && tx.feedbackData ? (
                                        <div className="flex flex-col gap-3">
                                            <div className="grid grid-cols-4 gap-1.5">
                                                {FEEDBACK_CRITERIA.map(({ key, emoji }) => (
                                                    <div key={key} className="bg-white rounded-xl p-2 text-center border border-gray-100">
                                                        <p className="text-lg">{emoji}</p>
                                                        <div className="flex justify-center mt-0.5">
                                                            {[1,2,3,4,5].map(s => <Star key={s} className={`w-2 h-2 ${tx.feedbackData.ratings[key] >= s ? 'fill-amber-400 text-amber-400' : 'fill-gray-200 text-gray-200'}`} />)}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                            {tx.feedbackData.favoriteDishIds && tx.feedbackData.favoriteDishIds.length > 0 && (
                                                <div className="flex flex-wrap gap-2">
                                                    {tx.feedbackData.favoriteDishIds.map((dishId: string) => {
                                                        const dish = data.menuItems.find((item: any) => item.id === dishId)
                                                        return dish ? (
                                                            <span key={dishId} className="text-xs font-bold text-primary-700 bg-primary-100/50 px-2 py-1 rounded-md">
                                                                ♥ {dish.name}
                                                            </span>
                                                        ) : null
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <button 
                                            onClick={() => triggerFeedback(tx.id)}
                                            className="w-full flex items-center justify-between bg-primary-50 hover:bg-primary-100 text-primary-700 font-bold text-sm px-4 py-3 rounded-xl transition-colors border border-primary-200/50"
                                        >
                                            <span>Rate Visit &amp; Earn Points</span>
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
             </div>
          )}
      </div>

      {/* Gamified Feedback Modal */}
      {showFeedbackModal && (
        <div className="fixed inset-0 bg-primary-950/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="bg-white/95 backdrop-blur-2xl border border-white/50 w-full max-w-sm rounded-[2.5rem] p-6 pb-8 shadow-2xl animate-in slide-in-from-bottom-10 shadow-primary-900/50 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-amber-300 via-orange-300 to-transparent opacity-20 blur-2xl pointer-events-none"></div>

                {/* Step indicator */}
                {feedbackStep < 3 && (
                  <div className="flex justify-center gap-2 mb-5">
                    {[1,2].map(s => (
                      <div key={s} className={`h-1.5 rounded-full transition-all duration-300 ${feedbackStep >= s ? 'bg-primary-500 w-8' : 'bg-gray-200 w-4'}`} />
                    ))}
                  </div>
                )}

                {/* ── STEP 1: Category Ratings ── */}
                {feedbackStep === 1 && (
                  <div className="relative z-10 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="w-14 h-14 bg-gradient-to-br from-amber-400 to-orange-500 rounded-[1rem] rotate-3 mx-auto mb-4 flex items-center justify-center shadow-lg shadow-orange-500/40 border border-white/50">
                       <Star className="w-7 h-7 text-white fill-current -rotate-3" />
                    </div>
                    <h3 className="text-2xl font-black text-center mb-1 text-gray-900 tracking-tight">Rate Your Visit</h3>
                    <p className="text-center text-primary-600 mb-6 text-sm font-bold bg-primary-50 rounded-xl px-4 py-1.5 max-w-max mx-auto">
                        +10 Bonus Points!
                    </p>

                    <div className="space-y-4 mb-6">
                      {FEEDBACK_CRITERIA.map(({ key, label, emoji }) => (
                        <div key={key}>
                          <div className="flex items-center justify-between mb-1.5">
                            <p className="text-sm font-black text-gray-700">{emoji} {label}</p>
                            <p className="text-xs font-bold text-gray-400">{ratings[key] > 0 ? ['','Poor','Fair','Good','Great','Excellent!'][ratings[key]] : 'Tap to rate'}</p>
                          </div>
                          <div className="flex gap-1.5">
                            {[1,2,3,4,5].map(s => (
                              <button key={s} onClick={() => setRatings(r => ({...r, [key]: s}))} className="flex-1 py-1.5 transition-all duration-200 hover:scale-110 active:scale-95">
                                <Star className={`w-full h-5 drop-shadow-sm transition-colors duration-200 ${ratings[key] >= s ? 'fill-amber-400 text-amber-500' : 'text-gray-200 fill-gray-100'}`} />
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => setFeedbackStep(2)}
                      disabled={!allRated}
                      className={`w-full py-4 rounded-2xl font-black tracking-wide text-sm transition-all duration-300 ${allRated ? 'bg-gray-900 text-white shadow-xl shadow-gray-900/30 hover:bg-black active:scale-95' : 'bg-gray-100 text-gray-400 pointer-events-none'}`}
                    >
                      Next → Pick Favourites
                    </button>
                    <button onClick={() => setShowFeedbackModal(false)} className="w-full mt-3 py-2 text-gray-400 text-xs font-bold hover:text-gray-600 transition-colors">Dismiss</button>
                  </div>
                )}

                {/* ── STEP 2: Multi-Select Dishes ── */}
                {feedbackStep === 2 && (
                  <div className="relative z-10 animate-in fade-in slide-in-from-right-4 duration-300">
                    <h3 className="text-2xl font-black text-center mb-1 text-gray-900 tracking-tight">Favourite Dishes</h3>
                    <p className="text-center text-gray-400 text-xs font-bold mb-5">Pick up to 3 dishes you loved <span className="text-gray-600">({selectedDishIds.length}/3)</span></p>

                    <div className="grid grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar mb-5">
                      {data.menuItems.map((item: any) => {
                        const isSelected = selectedDishIds.includes(item.id)
                        const isDisabled = !isSelected && selectedDishIds.length >= 3
                        return (
                          <button
                            key={item.id}
                            onClick={() => toggleDishSelection(item.id)}
                            disabled={isDisabled}
                            className={`flex flex-col border rounded-xl overflow-hidden transition-all text-left group ${
                              isSelected
                                ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500/30 scale-[1.02]'
                                : isDisabled
                                ? 'border-gray-100 bg-gray-50 opacity-40'
                                : 'border-gray-100 bg-white hover:border-gray-300'
                            }`}
                          >
                            <div className="h-16 w-full bg-gray-100 relative overflow-hidden">
                              {item.imageUrl && <img src={item.imageUrl} className={`w-full h-full object-cover transition-transform ${isSelected ? 'scale-110' : 'group-hover:scale-105'}`} alt="" />}
                              {isSelected && (
                                <div className="absolute inset-0 bg-primary-600/20 flex items-center justify-center backdrop-blur-[1px]">
                                  <CheckCircle2 className="w-7 h-7 fill-white" />
                                </div>
                              )}
                            </div>
                            <div className="p-2">
                              <p className={`text-[10px] font-bold truncate leading-tight ${isSelected ? 'text-primary-900' : 'text-gray-700'}`}>{item.name}</p>
                              <p className="text-[9px] text-gray-400 font-medium">₹{item.price}</p>
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    <button
                      onClick={submitFeedback}
                      disabled={!allRated}
                      className="w-full py-4 rounded-2xl font-black tracking-wide text-sm bg-gray-900 text-white shadow-xl shadow-gray-900/30 hover:bg-black active:scale-95 transition-all duration-300"
                    >
                      Submit &amp; Claim +10 Points
                    </button>
                    <button onClick={() => setFeedbackStep(1)} className="w-full mt-3 py-2 text-gray-400 text-xs font-bold hover:text-gray-600 transition-colors">← Back</button>
                  </div>
                )}

                {/* ── STEP 3: Confirmation ── */}
                {feedbackStep === 3 && (
                  <div className="text-center py-6 animate-in zoom-in-95 duration-500 relative z-10">
                    <div className="w-24 h-24 bg-gradient-to-br from-emerald-400 to-emerald-500 rounded-[1.5rem] rotate-6 flex items-center justify-center mx-auto mb-5 shadow-xl shadow-emerald-500/30 border border-white/50">
                        <CheckCircle2 className="w-12 h-12 text-white -rotate-6" />
                    </div>
                    <h3 className="text-3xl font-black text-gray-900 mb-1 tracking-tight">Awesome!</h3>
                    <p className="text-sm font-bold text-emerald-800 bg-emerald-50 inline-block px-5 py-2 rounded-xl border border-emerald-200 mt-2 shadow-sm mb-5">+10 Points Added 🎉</p>
                    
                    {/* Mini breakdown */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {FEEDBACK_CRITERIA.map(({ key, emoji }) => (
                        <div key={key} className="bg-gray-50 rounded-xl p-2 text-center border border-gray-100">
                          <p className="text-lg">{emoji}</p>
                          <div className="flex justify-center mt-0.5">
                            {[1,2,3,4,5].map(s => <Star key={s} className={`w-2 h-2 ${ratings[key] >= s ? 'fill-amber-400 text-amber-400' : 'fill-gray-200 text-gray-200'}`} />)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
        </div>
      )}

      <style jsx global>{`
         .custom-scrollbar::-webkit-scrollbar { width: 4px; }
         .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
         .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 4px; }
         .custom-scrollbar:hover::-webkit-scrollbar-thumb { background: #cbd5e1; }
      `}</style>
    </div>
  )
}
