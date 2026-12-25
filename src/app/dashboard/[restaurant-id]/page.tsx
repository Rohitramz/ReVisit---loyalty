"use client"

import {PageHelp} from "@/components/PageHelp";
import {Opening} from '@/components/Opening'
import {StampEditor} from '@/components/Club'
import {Retention} from "@/components/Retention"
import {Cases} from "@/components/Cases"
import {earn} from "@/lib/earn"
import { use, useMemo, useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ReVisitLogo } from "@/components/ReVisitLogo"
import { RewardFormModal, type RewardFormValues } from "@/components/RewardFormModal"
import { VoucherOfferBuilderModal } from "@/components/VoucherOfferBuilderModal"
import {Outreach} from "@/components/Outreach"
import { SegmentationCampaignModal } from "@/components/SegmentationCampaignModal"
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  Download,
  BarChart2,
  Star,
  TrendingUp,
  Users as UsersIcon,
  CreditCard,
  Activity,
  Info,
  Search,
  SlidersHorizontal,
  Plus,
  Sparkles,
  Trophy,
  Heart,
  AlertTriangle,
  UserX,
  UserPlus,
  Megaphone,
  ExternalLink,
  ChevronDown,
} from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, BarChart, Bar } from 'recharts'

type HoverTipState =
  | { open: false }
  | { open: true; title: string; body: string; top: number; left: number; align: "left" | "right" }

function FixedHoverTip({
  state,
}: {
  state: HoverTipState
}) {
  if (!state.open) return null
  const style: React.CSSProperties =
    state.align === "right"
      ? { position: "fixed", top: state.top, right: Math.max(12, window.innerWidth - state.left), zIndex: 9999 }
      : { position: "fixed", top: state.top, left: state.left, zIndex: 9999 }

  return (
    <div style={style}>
      <div className="bg-white border border-gray-200 rounded-2xl shadow-[0_10px_35px_rgb(0,0,0,0.12)] p-4 w-[280px]">
        <p className="text-[11px] font-black text-gray-900 uppercase tracking-wider mb-1">{state.title}</p>
        <p className="text-sm text-gray-600 font-medium leading-snug">{state.body}</p>
      </div>
    </div>
  )
}

type ProgramTierInput = {
  id: string
  name: string
  minPoints: number
  multiplier: number
}

type ProgramFormState = {
  pointsPerCurrencyUnit: number
  currencyUnit: number
  welcomeBonus: number
  bonusExpiryDays: string
  tiers: ProgramTierInput[]
  milestonesEnabled: boolean
  milestoneEvery: string
  milestoneRewardId: string
}

const FALLBACK_TIERS: Array<{ name: string; minPoints: number; multiplier: number }> = [
  { name: "Silver", minPoints: 0, multiplier: 1 },
  { name: "Gold", minPoints: 1000, multiplier: 1.25 },
  { name: "Platinum", minPoints: 5000, multiplier: 1.5 },
]

function makeTierId() {
  return `tier_${Math.random().toString(36).slice(2, 9)}`
}

function parseTierConfigForForm(raw: string | null | undefined): ProgramTierInput[] {
  if (!raw) return FALLBACK_TIERS.map((t) => ({ ...t, id: makeTierId() }))
  try {
    const parsed = JSON.parse(raw) as Array<{ name: string; minPoints: number; multiplier: number }>
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return FALLBACK_TIERS.map((t) => ({ ...t, id: makeTierId() }))
    }
    return parsed
      .map((t) => ({
        id: makeTierId(),
        name: String(t.name ?? "").trim() || "Tier",
        minPoints: Number(t.minPoints ?? 0),
        multiplier: Number(t.multiplier ?? 1),
      }))
      .sort((a, b) => a.minPoints - b.minPoints)
  } catch {
    return FALLBACK_TIERS.map((t) => ({ ...t, id: makeTierId() }))
  }
}

function buildProgramFormFromRestaurant(restaurant: any): ProgramFormState {
  return {
    pointsPerCurrencyUnit: Number(restaurant?.pointsPerCurrencyUnit ?? 10),
    currencyUnit: Number(restaurant?.currencyUnit ?? 100),
    welcomeBonus: Number(restaurant?.welcomeBonus ?? 0),
    bonusExpiryDays: restaurant?.bonusExpiryDays == null ? "" : String(restaurant.bonusExpiryDays),
    tiers: parseTierConfigForForm(restaurant?.tierConfig),
    milestonesEnabled: Number(restaurant?.milestoneEvery ?? 0) > 0,
    milestoneEvery: restaurant?.milestoneEvery == null ? "" : String(restaurant.milestoneEvery),
    milestoneRewardId: restaurant?.milestoneRewardId ?? "",
  }
}

function ensureProgramFormShape(input: unknown, restaurantFallback: any): ProgramFormState {
  if (!input || typeof input !== "object") return buildProgramFormFromRestaurant(restaurantFallback)
  const maybe = input as Partial<ProgramFormState> & { tierConfig?: string | null }
  if (Array.isArray(maybe.tiers)) {
    return {
      pointsPerCurrencyUnit: Number(maybe.pointsPerCurrencyUnit ?? restaurantFallback?.pointsPerCurrencyUnit ?? 10),
      currencyUnit: Number(maybe.currencyUnit ?? restaurantFallback?.currencyUnit ?? 100),
      welcomeBonus: Number(maybe.welcomeBonus ?? restaurantFallback?.welcomeBonus ?? 0),
      bonusExpiryDays: typeof maybe.bonusExpiryDays === "string" ? maybe.bonusExpiryDays : "",
      tiers: maybe.tiers,
      milestonesEnabled: Boolean(maybe.milestonesEnabled),
      milestoneEvery: typeof maybe.milestoneEvery === "string" ? maybe.milestoneEvery : "",
      milestoneRewardId: typeof maybe.milestoneRewardId === "string" ? maybe.milestoneRewardId : "",
    }
  }
  // Backward compatibility with previous programDraft shape (restaurant model object)
  return buildProgramFormFromRestaurant({
    ...restaurantFallback,
    ...maybe,
    tierConfig: typeof maybe.tierConfig === "string" ? maybe.tierConfig : restaurantFallback?.tierConfig,
  })
}

const SEGMENT_GUIDE: { name: string; scoreRange: string; detail: string }[] = [
  {
    name: "Champions",
    scoreRange: "80–100",
    detail:
      "Top ~20% by Health Score. They visit recently, often, and spend well relative to your other guests. Protect them with perks and recognition. avoid discount blasts.",
  },
  {
    name: "Loyal",
    scoreRange: "60–79",
    detail:
      "Upper-middle engagement. Steady repeat guests. Focus on habit reinforcement: small rewards, upsell, and milestone celebrations.",
  },
  {
    name: "Promising",
    scoreRange: "40–59",
    detail:
      "Middle of the pack. Enough signal to invest in, but not a strong habit yet. Timely nudges and specific reasons to return work best.",
  },
  {
    name: "Needs Attention",
    scoreRange: "20–39",
    detail:
      "Below-average engagement. visit recency, frequency, or spend has fallen vs peers. Time-bound win-back offers and light check-ins.",
  },
  {
    name: "Dormant",
    scoreRange: "0–19",
    detail:
      "Lowest engagement. Long inactivity or negligible recent spend. Requires a strong comeback offer with a clear 'why now'.",
  },
  {
    name: "New",
    scoreRange: "0–1 visits",
    detail:
      "Joined the program or completed at most one visit. Activation cohort. explain value, remove friction, incentivize the first return.",
  },
]

function lastPaidVisitDisplay(days: number | null | undefined): { primary: string; sub?: string; className: string } {
  if (days == null) {
    return { primary: "-", sub: "No paid visit yet", className: "text-gray-400" }
  }
  if (days < 20) {
    return { primary: `${days}d`, sub: "ago", className: "text-emerald-600" }
  }
  if (days < 60) {
    return { primary: `${days}d`, sub: "ago", className: "text-amber-600" }
  }
  return { primary: `${days}d`, sub: "ago", className: "text-red-600" }
}

function healthScoreColor(score: number | null): string {
  if (score === null) return "text-gray-400"
  if (score >= 80) return "text-emerald-600"
  if (score >= 60) return "text-blue-600"
  if (score >= 40) return "text-violet-600"
  if (score >= 20) return "text-amber-600"
  return "text-red-500"
}

function healthScoreBg(score: number | null): string {
  if (score === null) return "bg-gray-100"
  if (score >= 80) return "bg-emerald-50"
  if (score >= 60) return "bg-blue-50"
  if (score >= 40) return "bg-violet-50"
  if (score >= 20) return "bg-amber-50"
  return "bg-red-50"
}

function SegmentBadge({ name }: { name: string }) {
  const Icon =
    name === "Champions"
      ? Trophy
      : name === "Loyal"
        ? Heart
        : name === "Promising"
          ? TrendingUp
          : name === "Needs Attention"
            ? AlertTriangle
            : name === "Dormant"
              ? UserX
              : name === "New"
                ? UserPlus
                : Info
  const cls =
    name === "Champions"
      ? "bg-emerald-50 text-emerald-900 border-emerald-200"
      : name === "Loyal"
        ? "bg-blue-50 text-blue-900 border-blue-200"
        : name === "Promising"
          ? "bg-violet-50 text-violet-900 border-violet-200"
          : name === "Needs Attention"
            ? "bg-amber-50 text-amber-900 border-amber-200"
            : name === "Dormant"
              ? "bg-red-50 text-red-900 border-red-200"
              : name === "New"
                ? "bg-slate-50 text-slate-800 border-slate-200"
                : "bg-gray-50 text-gray-800 border-gray-200"
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-black border w-max shadow-sm ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {name}
    </span>
  )
}

export default function DashboardPage({ params }: { params: Promise<{ "restaurant-id": string }> }) {
  const router = useRouter()
  const unwrappedParams = use(params)
  const restaurantId = unwrappedParams["restaurant-id"]

  const [pin, setPin] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [error, setError] = useState("")

  const [activeTab, setActiveTab] = useState<"overview" | "feedback" | "customers" | "rewards" | "offers" | "program" | "messaging" | "competitors">("overview")
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Customer list UX
  const [customerQuery, setCustomerQuery] = useState("")
  const [segmentFilter, setSegmentFilter] = useState<string>("All")
  // statusFilter removed. filtering is now segment-based via Health Score
  const [sortBy, setSortBy] = useState<"priority" | "points" | "lifetime" | "name">("priority")
  const [hoverTip, setHoverTip] = useState<HoverTipState>({ open: false })
  const [sessionPin, setSessionPin] = useState<string>("")
  const [offersData, setOffersData] = useState<any[]>([])
  const [offersLoading, setOffersLoading] = useState(false)
  const [programSaving, setProgramSaving] = useState(false)
  const [sampleBill,setSampleBill]=useState("500")
  const [sampleLifetime,setSampleLifetime]=useState("0")
  const [settingsSaved,saved]=useState(false)
  const [programDraft, setProgramDraft] = useState<ProgramFormState | null>(null)
  const [programError, setProgramError] = useState("")
  const [programFieldErrors, setProgramFieldErrors] = useState<Record<string, string>>({})
  const [programToast, setProgramToast] = useState<string | null>(null)
  const [offerBuilderOpen, setOfferBuilderOpen] = useState(false)
  const [offerBuilderMode, setOfferBuilderMode] = useState<"create" | "edit">("create")
  const [offerBuilderInitial, setOfferBuilderInitial] = useState<any | null>(null)

  const [rewardsState, setRewardsState] = useState<any[]>([])
  const [rewardModalOpen, setRewardModalOpen] = useState(false)
  const [rewardModalMode, setRewardModalMode] = useState<"create" | "edit">("create")
  const [editingReward, setEditingReward] = useState<any | null>(null)
  const [rewardModalError, setRewardModalError] = useState("")
  const [rewardSaving, setRewardSaving] = useState(false)
  const [rewardToast, setRewardToast] = useState<string | null>(null)
  const [rewardToggleError, setRewardToggleError] = useState<string | null>(null)
  const [rewardTogglingId, setRewardTogglingId] = useState<string | null>(null)
  const [segmentCampaignOpen, setSegmentCampaignOpen] = useState(false)

  // Feedback analytics UX (dish-focused)
  const [feedbackAnalytics, setFeedbackAnalytics] = useState<any>(null)
  const [feedbackAnalyticsLoading, setFeedbackAnalyticsLoading] = useState(false)
  const [feedbackAnalyticsError, setFeedbackAnalyticsError] = useState<string | null>(null)

  // Feedback bonus settings UX (owner-configurable)
  const [feedbackSettingsLoading, setFeedbackSettingsLoading] = useState(false)
  const [feedbackSettingsError, setFeedbackSettingsError] = useState<string | null>(null)
  const [feedbackSettings, setFeedbackSettings] = useState<{
    normalFeedbackBonusPoints: number
    enhancedFeedbackBonusPoints: number
  } | null>(null)

  const [feedbackNormalBonusInput, setFeedbackNormalBonusInput] = useState<number>(10)
  const [feedbackEnhancedBonusInput, setFeedbackEnhancedBonusInput] = useState<number>(15)
  const [feedbackSettingsSaving, setFeedbackSettingsSaving] = useState(false)

  // Raw feedback feed UX
  const [feedbackFeedOpen, setFeedbackFeedOpen] = useState(false)
  const [feedbackFeedLoading, setFeedbackFeedLoading] = useState(false)
  const [feedbackFeedError, setFeedbackFeedError] = useState<string | null>(null)
  const [feedbackFeedData, setFeedbackFeedData] = useState<any[] | null>(null)

  const [feedbackRangeDays, setFeedbackRangeDays] = useState<number>(90)
  const [feedbackMinMentions, setFeedbackMinMentions] = useState<number>(3)
  const [feedbackSegmentFilter, setFeedbackSegmentFilter] = useState<string>("All")

  const [dishDetailOpen, setDishDetailOpen] = useState(false)
  const [dishDetail, setDishDetail] = useState<any>(null)

  const filteredSegmentationCustomers = useMemo(() => {
    const list = (dashboardData?.customers ?? []) as Array<Record<string, unknown>>
    const q = customerQuery.trim().toLowerCase()
    return list.filter((c) => {
      const matchesQuery =
        q.length === 0 ||
        String(c.name ?? "").toLowerCase().includes(q) ||
        String(c.phone ?? "").toLowerCase().includes(q)
      const matchesSegment = segmentFilter === "All" || c.segment === segmentFilter
      return matchesQuery && matchesSegment
    })
  }, [dashboardData?.customers, customerQuery, segmentFilter])

  const sortedSegmentationCustomers = useMemo(() => {
    return [...filteredSegmentationCustomers].sort((a, b) => {
      if (sortBy === "name") return String(a.name ?? "").localeCompare(String(b.name ?? ""))
      if (sortBy === "points") return Number(b.points ?? 0) - Number(a.points ?? 0)
      if (sortBy === "lifetime") return Number(b.lifetimePoints ?? 0) - Number(a.lifetimePoints ?? 0)
      // Default: sort by health score descending (highest engagement first)
      const sa = a.healthScore as number | null
      const sb = b.healthScore as number | null
      return (sb ?? -1) - (sa ?? -1)
    })
  }, [filteredSegmentationCustomers, sortBy])

  const exportCustomersHref = useMemo(() => {
    const p = new URLSearchParams()
    if (sessionPin) p.set("pin", sessionPin)
    const t = customerQuery.trim()
    if (t) p.set("q", t)
    if (segmentFilter !== "All") p.set("segment", segmentFilter)
    return `/api/dashboard/${restaurantId}/export?${p.toString()}`
  }, [restaurantId, sessionPin, customerQuery, segmentFilter])

  const applyRewards = (fn: (prev: any[]) => any[]) => {
    setRewardsState((prev) => {
      const next = fn(prev)
      setDashboardData((d: any) => (d ? { ...d, rewards: next } : d))
      return next
    })
  }

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      setSessionPin(sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? "")
    } catch {
      setSessionPin("")
    }
  }, [restaurantId])

  useEffect(() => {
    if (!isAuthenticated || activeTab !== "offers") return
    const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
    if (!pin) return
    let cancelled = false
    ;(async () => {
      setOffersLoading(true)
      try {
        const res = await fetch(`/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`)
        const json = await res.json()
        if (!cancelled && res.ok && json.success) setOffersData(json.offers ?? [])
      } finally {
        if (!cancelled) setOffersLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, activeTab, restaurantId])

  // Fetch dish-focused feedback analytics whenever Feedback or Overview is active.
  useEffect(() => {
    if (!isAuthenticated || (activeTab !== "feedback" && activeTab !== "overview")) return

    let pinToUse = sessionPin
    try {
      pinToUse = pinToUse || sessionStorage.getItem(`revisit_dash_${restaurantId}`) || ""
    } catch {
      pinToUse = ""
    }
    if (!pinToUse) return

    let cancelled = false
    ;(async () => {
      setFeedbackAnalyticsLoading(true)
      setFeedbackAnalyticsError(null)
      setDishDetailOpen(false)
      setDishDetail(null)
      try {
        const qs = new URLSearchParams()
        qs.set("pin", pinToUse)
        // Overview uses a stable snapshot; Feedback tab uses user-selected filters.
        const isOverview = activeTab === "overview"
        qs.set("rangeDays", String(isOverview ? 90 : feedbackRangeDays))
        qs.set("minMentions", String(isOverview ? 3 : feedbackMinMentions))
        if (!isOverview && feedbackSegmentFilter && feedbackSegmentFilter !== "All") qs.set("segment", feedbackSegmentFilter)

        const res = await fetch(`/api/dashboard/${restaurantId}/feedback?${qs.toString()}`)
        const json = await res.json()
        if (cancelled) return

        if (res.ok && json.success) {
          setFeedbackAnalytics(json.analytics ?? null)
        } else {
          setFeedbackAnalyticsError(json?.error || "Failed to load feedback analytics.")
          setFeedbackAnalytics(null)
        }
      } catch (e) {
        if (cancelled) return
        setFeedbackAnalyticsError("Network error while loading feedback analytics.")
        setFeedbackAnalytics(null)
      } finally {
        if (!cancelled) setFeedbackAnalyticsLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, activeTab, restaurantId, sessionPin, feedbackRangeDays, feedbackMinMentions, feedbackSegmentFilter])

  // Fetch owner-configurable feedback bonus settings.
  useEffect(() => {
    if (!isAuthenticated || activeTab !== "feedback") return
    if (!sessionPin) return

    let cancelled = false
    ;(async () => {
      setFeedbackSettingsLoading(true)
      setFeedbackSettingsError(null)
      try {
        const res = await fetch(
          `/api/dashboard/${restaurantId}/feedback-settings?pin=${encodeURIComponent(sessionPin)}`
        )
        const json = await res.json()
        if (cancelled) return
        if (res.ok && json.success) {
          const s = json.settings
          setFeedbackSettings(s)
          setFeedbackNormalBonusInput(Number(s.normalFeedbackBonusPoints ?? 10))
          setFeedbackEnhancedBonusInput(Number(s.enhancedFeedbackBonusPoints ?? 15))
        } else {
          setFeedbackSettingsError(json?.error ?? "Failed to load feedback settings.")
          setFeedbackSettings(null)
        }
      } catch (e) {
        if (cancelled) return
        setFeedbackSettingsError("Network error while loading feedback settings.")
        setFeedbackSettings(null)
      } finally {
        if (!cancelled) setFeedbackSettingsLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, activeTab, restaurantId, sessionPin])

  const openTip = (e: React.MouseEvent, title: string, body: string, align: "left" | "right" = "left") => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const left = Math.min(rect.left, window.innerWidth - 300)
    const top = rect.bottom + 10
    setHoverTip({ open: true, title, body, left: Math.max(12, left), top: Math.min(top, window.innerHeight - 160), align })
  }
  const closeTip = () => setHoverTip({ open: false })

  // 1. Auth Check on Mount
  useEffect(() => {
    const sessionPin = sessionStorage.getItem(`revisit_dash_${restaurantId}`)
    if (sessionPin) {
      verifyPin(sessionPin)
    } else {
      setLoading(false)
    }
  }, [restaurantId])

  const verifyPin = async (pinToTest: string) => {
    setLoading(true)
    setError("")
    try {
      // We do a lightweight check via the dashboard API. 
      // Important: IN PROD this should really be a separate POST /auth endpoint with HTTP-only cookies.
      // For MVP, we pass the pin securely to get the data.
      
      const res = await fetch(`/api/dashboard/${restaurantId}?pin=${pinToTest}`)
      if (res.ok) {
          const data = await res.json()
          if (data.success) {
              sessionStorage.setItem(`revisit_dash_${restaurantId}`, pinToTest)
              setDashboardData(data)
              setIsAuthenticated(true)
              if(new URLSearchParams(location.search).has("reviews"))setActiveTab("feedback")
              setRewardsState(data.rewards ?? [])
              // Prime offer list and program builder from server data
              setOffersData(data.offers ?? [])
              setProgramDraft(buildProgramFormFromRestaurant(data.restaurant))
          } else {
              setError(data.error || "Dashboard access failed")
              sessionStorage.removeItem(`revisit_dash_${restaurantId}`)
          }
      } else if (res.status === 404) {
          setError("Restaurant not found. If you re-seeded the database, the restaurant ID in the URL changed.")
          sessionStorage.removeItem(`revisit_dash_${restaurantId}`)
      } else if (res.status === 401 || res.status === 403) {
          setError("Incorrect PIN.")
          sessionStorage.removeItem(`revisit_dash_${restaurantId}`)
      } else {
          setError("Unable to load dashboard.")
      }
    } catch (e) {
      setError("Network error.")
    }
    setLoading(false)
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    verifyPin(pin)
  }

  const handleLogout = () => {
    sessionStorage.removeItem(`revisit_dash_${restaurantId}`)
    setIsAuthenticated(false)
    setDashboardData(null)
    setRewardsState([])
  }

  const openRewardCreate = () => {
    setRewardModalMode("create")
    setEditingReward(null)
    setRewardModalError("")
    setRewardModalOpen(true)
  }

  const openRewardEdit = (reward: any) => {
    setRewardModalMode("edit")
    setEditingReward(reward)
    setRewardModalError("")
    setRewardModalOpen(true)
  }

  const handleRewardModalSubmit = async (values: RewardFormValues) => {
    const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
    setRewardSaving(true)
    setRewardModalError("")
    try {
      if (rewardModalMode === "create") {
        const res = await fetch(`/api/dashboard/rewards?pin=${encodeURIComponent(pin)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId,
            name: values.name,
            description: values.description || null,
            pointsCost: values.pointsCost,
            isActive: values.isActive,
          }),
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          setRewardModalError(json.error || "Failed to create reward.")
          return
        }
        applyRewards((prev) => [json.reward, ...prev])
        setRewardToast("Reward created.")
        setRewardModalOpen(false)
        setTimeout(() => setRewardToast(null), 4000)
      } else if (editingReward) {
        const res = await fetch(`/api/dashboard/rewards/${editingReward.id}?pin=${encodeURIComponent(pin)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantId,
            name: values.name,
            description: values.description || null,
            pointsCost: values.pointsCost,
            isActive: values.isActive,
          }),
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          setRewardModalError(json.error || "Failed to update reward.")
          return
        }
        applyRewards((prev) => prev.map((r) => (r.id === editingReward.id ? json.reward : r)))
        setRewardToast("Reward updated.")
        setRewardModalOpen(false)
        setTimeout(() => setRewardToast(null), 4000)
      }
    } catch {
      setRewardModalError("Network error.")
    } finally {
      setRewardSaving(false)
    }
  }

  const toggleRewardActive = async (reward: any) => {
    const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
    setRewardToggleError(null)
    setRewardTogglingId(reward.id)
    const next = !reward.isActive
    try {
      const res = await fetch(`/api/dashboard/rewards/${reward.id}?pin=${encodeURIComponent(pin)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          isActive: next,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setRewardToggleError(json.error || "Could not update reward.")
        return
      }
      applyRewards((prev) => prev.map((r) => (r.id === reward.id ? json.reward : r)))
      setRewardToast(next ? "Reward activated." : "Reward deactivated.")
      setTimeout(() => setRewardToast(null), 4000)
    } catch {
      setRewardToggleError("Network error.")
    } finally {
      setRewardTogglingId(null)
    }
  }

  const updateProgram = (updater: (prev: ProgramFormState) => ProgramFormState) => {
    setProgramDraft((prev) => {
      const base = ensureProgramFormShape(prev, dashboardData?.restaurant)
      return updater(base)
    })
  }

  const addTierRow = () => {
    updateProgram((prev) => ({
      ...prev,
      tiers: [...prev.tiers, { id: makeTierId(), name: `Tier ${prev.tiers.length + 1}`, minPoints: 0, multiplier: 1 }],
    }))
  }

  const removeTierRow = (id: string) => {
    updateProgram((prev) => ({
      ...prev,
      tiers: prev.tiers.filter((t) => t.id !== id),
    }))
  }

  const patchTierRow = (id: string, patch: Partial<ProgramTierInput>) => {
    updateProgram((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }))
  }

  const validateProgramDraft = (draft: ProgramFormState): { ok: boolean; fieldErrors: Record<string, string>; formError: string } => {
    const fieldErrors: Record<string, string> = {}

    if (!Number.isFinite(draft.pointsPerCurrencyUnit) || draft.pointsPerCurrencyUnit <= 0) {
      fieldErrors.pointsPerCurrencyUnit = "Points must be a positive number."
    }
    if (!Number.isFinite(draft.currencyUnit) || draft.currencyUnit <= 0) {
      fieldErrors.currencyUnit = "Spend unit must be a positive number."
    }
    if (!Number.isFinite(draft.welcomeBonus) || draft.welcomeBonus < 0) {
      fieldErrors.welcomeBonus = "Welcome bonus must be 0 or more."
    }
    if (draft.bonusExpiryDays !== "") {
      const d = Number(draft.bonusExpiryDays)
      if (!Number.isFinite(d) || d < 0) fieldErrors.bonusExpiryDays = "Expiry days must be blank or 0+."
    }

    if (!draft.tiers.length) {
      fieldErrors.tiers = "Add at least one tier."
    }

    const sorted = [...draft.tiers].sort((a, b) => a.minPoints - b.minPoints)
    const namesSeen = new Set<string>()
    sorted.forEach((tier, idx) => {
      if (!tier.name.trim()) fieldErrors[`tier_name_${tier.id}`] = "Tier name is required."
      const key = tier.name.trim().toLowerCase()
      if (key && namesSeen.has(key)) fieldErrors[`tier_name_${tier.id}`] = "Tier names must be unique."
      if (key) namesSeen.add(key)
      if (!Number.isFinite(tier.minPoints) || tier.minPoints < 0) fieldErrors[`tier_min_${tier.id}`] = "Min points must be 0+."
      if (!Number.isFinite(tier.multiplier) || tier.multiplier <= 0) fieldErrors[`tier_mult_${tier.id}`] = "Multiplier must be > 0."
      if (idx === 0 && tier.minPoints !== 0) fieldErrors[`tier_min_${tier.id}`] = "First tier must start at 0."
      if (idx > 0 && tier.minPoints <= sorted[idx - 1].minPoints) fieldErrors[`tier_min_${tier.id}`] = "Each next tier must have higher min points."
    })

    if (draft.milestonesEnabled) {
      const n = Number(draft.milestoneEvery)
      if (!Number.isFinite(n) || n < 1) fieldErrors.milestoneEvery = "Milestone interval must be 1 or more."
      if (!draft.milestoneRewardId) fieldErrors.milestoneRewardId = "Select a reward for milestones."
    }

    const ok = Object.keys(fieldErrors).length === 0
    return {
      ok,
      fieldErrors,
      formError: ok ? "" : "Please fix the highlighted fields before saving.",
    }
  }

  const resetProgramDraft = () => {
    setProgramFieldErrors({})
    setProgramError("")
    setProgramDraft(buildProgramFormFromRestaurant(dashboardData?.restaurant))
  }

  const saveProgramDraft = async () => {
    const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
    const draft = ensureProgramFormShape(programDraft, dashboardData?.restaurant)
    const validation = validateProgramDraft(draft)
    setProgramFieldErrors(validation.fieldErrors)
    setProgramError(validation.formError)
    if (!validation.ok) return

    const sortedTiers = [...draft.tiers]
      .map((t) => ({ name: t.name.trim(), minPoints: Number(t.minPoints), multiplier: Number(t.multiplier) }))
      .sort((a, b) => a.minPoints - b.minPoints)

    setProgramSaving(true)
    setProgramError("")
    try {
      const res = await fetch(`/api/dashboard/${restaurantId}/program?pin=${pin}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pointsPerCurrencyUnit: Number(draft.pointsPerCurrencyUnit),
          currencyUnit: Number(draft.currencyUnit),
          welcomeBonus: Number(draft.welcomeBonus),
          bonusExpiryDays: draft.bonusExpiryDays === "" ? null : Number(draft.bonusExpiryDays),
          tierConfig: JSON.stringify(sortedTiers),
          milestoneEvery: draft.milestonesEnabled ? Number(draft.milestoneEvery) : null,
          milestoneRewardId: draft.milestonesEnabled ? (draft.milestoneRewardId || null) : null,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        setProgramError(json.error || "Failed to save program.")
      } else {
        await verifyPin(pin)
        setProgramToast("Program saved successfully.")
        setTimeout(() => setProgramToast(null), 3500)
      }
    } catch {
      setProgramError("Network error.")
    }
    setProgramSaving(false)
  }

  if (loading) return <Opening label="Owner dashboard"/>

  // ─── LOGIN SCREEN ─────────────────────────────────────────────────────────────
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#faf8fc] flex items-center justify-center p-6 relative overflow-hidden">
        {/* Aesthetic Background Orbs */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-300/20 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-400/20 rounded-full blur-[100px]"></div>

        <div className="bg-white/70 backdrop-blur-xl border border-white p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] w-full max-w-md relative z-10 text-center animate-in slide-in-from-bottom-5 duration-500">
          <div className="flex justify-center mb-6">
             <div className="w-16 h-16 bg-gradient-to-tr from-primary-500 to-primary-700 rounded-2xl flex items-center justify-center shadow-lg shadow-primary-500/30">
                 <LayoutDashboard className="w-8 h-8 text-white" />
             </div>
          </div>
          
          <h1 className="text-3xl font-black text-gray-900 tracking-tight mb-2">Owner Dashboard</h1>
          <p className="text-gray-500 mb-8 font-medium">Enter your 4-digit PIN to access restaurant analytics.</p>
          
          <form onSubmit={handleLogin} className="space-y-6">
            <input 
              type="password" 
              maxLength={4}
              pattern="\d*"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full text-center text-4xl tracking-[1em] font-black bg-white border border-gray-200 rounded-2xl py-5 focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm"
              autoFocus
            />
            {error && <p className="text-red-500 text-sm font-bold bg-red-50 p-3 rounded-xl border border-red-100">{error}</p>}
            <button type="submit" disabled={pin.length < 4} className="w-full btn-primary py-4 rounded-xl text-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-primary-500/20 border border-primary-400">
              Access Dashboard
            </button>
          </form>
          
          <div className="mt-8 pt-6 border-t border-gray-100">
            <ReVisitLogo size="md" />
          </div>
        </div>
      </div>
    )
  }

  // ─── MAIN DASHBOARD ─────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#f3f4f6] flex text-gray-900 font-sans">
        
       {/* Sidebar Navigation */}
       <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 flex-col h-screen sticky top-0">
           <div className="p-6 border-b border-gray-100">
               <ReVisitLogo size="md" />
               <p className="text-xs text-gray-400 font-bold tracking-widest uppercase mt-4">Analytics Hub</p>
           </div>
           
           <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
               <button onClick={() => setActiveTab("overview")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'overview' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <LayoutDashboard className="w-5 h-5" /> Overview
               </button>
               <button onClick={() => setActiveTab("feedback")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'feedback' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <Star className="w-5 h-5" /> Feedback & Dishes
               </button>
               <button onClick={() => setActiveTab("customers")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'customers' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <Users className="w-5 h-5" /> Customers
               </button>
               <button onClick={() => setActiveTab("offers")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'offers' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <Sparkles className="w-5 h-5" /> Offers
               </button>
               <button onClick={() => setActiveTab("program")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'program' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <SlidersHorizontal className="w-5 h-5" /> Program Builder
               </button>
               <button onClick={() => setActiveTab("rewards")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'rewards' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <Award className="w-5 h-5" /> Rewards Manager
               </button>
               <button onClick={() => setActiveTab("messaging")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'messaging' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <MessageSquare className="w-5 h-5" /> Messaging
               </button>
               <button onClick={() => setActiveTab("competitors")} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'competitors' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                   <BarChart2 className="w-5 h-5" /> Competitor Intel
               </button>
           </nav>
       </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="absolute inset-0 bg-gray-900/40 backdrop-blur-[2px]" />
          <div
            className="absolute left-0 top-0 h-full w-[82%] max-w-xs bg-white border-r border-gray-200 shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-2 mb-2">
              <ReVisitLogo size="md" />
              <button
                type="button"
                className="w-10 h-10 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-700"
                onClick={() => setSidebarOpen(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="space-y-2 overflow-y-auto pr-1">
              <button onClick={() => { setActiveTab("overview"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'overview' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <LayoutDashboard className="w-5 h-5" /> Overview
              </button>
              <button onClick={() => { setActiveTab("feedback"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'feedback' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <Star className="w-5 h-5" /> Feedback & Dishes
              </button>
              <button onClick={() => { setActiveTab("customers"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'customers' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <Users className="w-5 h-5" /> Customers
              </button>
              <button onClick={() => { setActiveTab("offers"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'offers' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <Sparkles className="w-5 h-5" /> Offers
              </button>
              <button onClick={() => { setActiveTab("program"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'program' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <SlidersHorizontal className="w-5 h-5" /> Program Builder
              </button>
              <button onClick={() => { setActiveTab("rewards"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'rewards' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <Award className="w-5 h-5" /> Rewards Manager
              </button>
              <button onClick={() => { setActiveTab("messaging"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'messaging' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <MessageSquare className="w-5 h-5" /> Messaging
              </button>
              <button onClick={() => { setActiveTab("competitors"); setSidebarOpen(false) }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'competitors' ? 'bg-primary-500 text-white shadow-md shadow-primary-500/20' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                  <BarChart2 className="w-5 h-5" /> Competitor Intel
              </button>
            </nav>
          </div>
        </div>
      )}

       {/* Main Context Area */}
       <main className="flex-1 flex flex-col h-screen min-h-0 overflow-hidden">
           {/* Top Header */}
           <header className="h-16 md:h-20 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-8 shrink-0">
               <div className="flex items-center gap-3">
                   <button
                     type="button"
                     className="md:hidden w-10 h-10 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-700"
                     onClick={() => setSidebarOpen(true)}
                   >
                     <Menu className="w-5 h-5" />
                   </button>
               <div>
                   <h2 className="text-base md:text-2xl font-black tracking-tight">Owner dashboard</h2>
                   <p className="hidden md:block text-sm text-gray-500 font-medium">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
               </div>
               </div>
               <div className="flex items-center gap-4">
                   <button aria-label="Lock and log out" onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors">
                       <LogOut className="w-4 h-4" /> <span className="hidden md:inline">Lock &amp; Log Out</span>
                   </button>
                   <PageHelp page={activeTab}/>
               </div>
           </header>
           
           {/* Content Scroll Area */}
           <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 md:p-8 scroll-smooth">
               <div className="max-w-6xl mx-auto">
                   
                   {activeTab === "overview" && dashboardData?.summary && (
                       <div className="animate-in fade-in duration-300 space-y-6">
                           
                           {/* TOP ROW: KPIs */}
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                               
                               <div className="bg-gradient-to-br from-primary-500 to-primary-700 p-6 rounded-3xl shadow-lg shadow-primary-500/20 text-white relative overflow-hidden">
                                   <div className="absolute top-[-20%] right-[-10%] w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                                   <div className="flex justify-between items-start mb-4">
                                       <div>
                                           <p className="text-primary-100 font-medium text-sm">Total Revenue (Proxy) <PageHelp section="revenue"/></p>
                                           <h3 className="text-4xl font-black mt-1">₹{dashboardData.revenueProxy?.thisMonthBills.toLocaleString()}</h3>
                                       </div>
                                       <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                                           <CreditCard className="w-5 h-5 text-white" />
                                       </div>
                                   </div>
                                   <div className="flex items-center gap-2 mt-4 text-sm font-medium">
                                       {dashboardData.revenueProxy?.billChangePercent >= 0 ? (
                                           <span className="flex items-center gap-1 text-emerald-300 bg-black/20 px-2 py-1 rounded-lg">
                                               <ArrowUpRight className="w-3 h-3" /> +{dashboardData.revenueProxy?.billChangePercent.toFixed(1)}%
                                           </span>
                                       ) : (
                                           <span className="flex items-center gap-1 text-red-300 bg-black/20 px-2 py-1 rounded-lg">
                                               <ArrowDownRight className="w-3 h-3" /> {dashboardData.revenueProxy?.billChangePercent.toFixed(1)}%
                                           </span>
                                       )}
                                       <span className="text-primary-200">vs last month</span>
                                   </div>
                               </div>

                               <div className="bg-gray-900 p-6 rounded-3xl shadow-lg text-white relative overflow-hidden">
                                   <div className="absolute bottom-[-20%] left-[-10%] w-32 h-32 bg-primary-500/20 rounded-full blur-2xl"></div>
                                   <div className="flex justify-between items-start mb-4">
                                       <div>
                                           <p className="text-gray-400 font-medium text-sm">Total Members <PageHelp section="members"/></p>
                                           <h3 className="text-4xl font-black mt-1">{dashboardData.summary.totalMembers.toLocaleString()}</h3>
                                       </div>
                                       <div className="p-2 bg-white/10 rounded-xl backdrop-blur-sm">
                                           <UsersIcon className="w-5 h-5 text-gray-300" />
                                       </div>
                                   </div>
                                   <div className="flex items-center gap-2 mt-4 text-sm font-medium">
                                        <span className="flex items-center gap-1 text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-lg">
                                            <ArrowUpRight className="w-3 h-3" /> +{dashboardData.retention?.newThisMonth} new
                                        </span>
                                       <span className="text-gray-500">this month</span>
                                   </div>
                               </div>

                               <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col justify-between">
                                  {(() => {
                                    const ss = dashboardData?.segmentationSummary
                                    const total = ss?.totalMembers ?? dashboardData?.summary?.totalMembers ?? 0
                                    const ht = ss?.healthScoreTrend
                                    const direction = ht?.direction as string | undefined
                                    const badge =
                                      direction === "improving"
                                        ? { bg: "bg-emerald-50", border: "border-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500", label: "Improving" }
                                        : direction === "worsening"
                                          ? { bg: "bg-red-50", border: "border-red-100", text: "text-red-700", dot: "bg-red-500", label: "Worsening" }
                                          : { bg: "bg-gray-50", border: "border-gray-200", text: "text-gray-700", dot: "bg-gray-500", label: "Stable" }
                                    return (
                                      <div>
                                        <p className="text-gray-500 font-medium text-sm flex justify-between items-center">
                                          Customer health (RFM) <PageHelp section="health"/>
                                          <Activity className="w-4 h-4 text-primary-500" />
                                        </p>

                                        <div className="mt-4 flex items-start justify-between gap-3">
                                          <div>
                                            <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Avg Health Score</p>
                                            <p className="text-3xl font-black text-gray-900 mt-1 tabular-nums">{ss?.avgHealthScore ?? "-"}<span className="text-sm font-bold text-gray-400">/100</span></p>
                                          </div>
                                          <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border ${badge.border} ${badge.bg} ${badge.text}`}>
                                            <span className={`w-2.5 h-2.5 rounded-full ${badge.dot}`} />
                                            <div className="flex flex-col leading-tight">
                                              <span className="text-xs font-black">{badge.label}</span>
                                              <span className="text-[11px] font-bold opacity-90">Δ Avg: {ht?.deltaAvg ?? "-"}</span>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="mt-4 space-y-2">
                                          <div className="flex items-center justify-between">
                                            <span className="text-sm font-bold text-gray-700">Needs Attention + Dormant</span>
                                            <span className="font-black text-amber-900">{ss?.needsAttentionCount ?? 0}</span>
                                          </div>
                                          <div className="flex items-center justify-between">
                                            <span className="text-sm font-bold text-gray-700">Revenue at risk (90d)</span>
                                            <span className="font-black text-red-900">₹{(ss?.revenueAtRisk ?? 0).toLocaleString()}</span>
                                          </div>
                                          <p className="text-xs text-gray-500 font-medium">
                                            {total > 0 ? ((ss?.needsAttentionCount ?? 0) / total * 100).toFixed(0) : 0}% of members are win-back candidates.
                                          </p>
                                        </div>
                                      </div>
                                    )
                                  })()}
                               </div>

                           </div>

                           <Cases pin={sessionPin} onViewAll={() => setActiveTab("feedback")}/>
                           {/* ACTION STRIP */}
                           <div className="bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-5">
                             <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                               <div>
                                 <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Next actions <PageHelp section="next-actions"/></p>
                                 <p className="text-sm font-bold text-gray-900 mt-1">Jump to the section you need right now.</p>
                               </div>
                               <div className="flex flex-wrap gap-2">
                                 <button onClick={() => setActiveTab("feedback")} className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50">Review feedback</button>
                                 <button onClick={() => setActiveTab("customers")} className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50">Win-back customers</button>
                                 <button onClick={() => setActiveTab("offers")} className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50">Create voucher</button>
                                 <button onClick={() => setActiveTab("program")} className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50">Adjust program</button>
                                 <button onClick={() => setActiveTab("rewards")} className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50">Add reward</button>
                               </div>
                             </div>
                           </div>

                           {/* MIDDLE ROW: Small Metrics */}
                           <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500"><Star className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Feedback coverage (90d) <PageHelp section="coverage"/></p>
                                       <h4 className="text-xl font-black text-gray-900">
                                         {feedbackAnalytics?.overall?.responseRate?.toFixed?.(1) ?? "-"}<span className="text-sm font-medium text-gray-400">%</span>
                                       </h4>
                                       <p className="text-[11px] text-gray-500 font-bold mt-0.5">Enhanced share: {feedbackAnalytics?.overall?.enhancedShare?.toFixed?.(1) ?? "-"}%</p>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500"><TrendingUp className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Food score (90d) <PageHelp section="food-score"/></p>
                                       <h4 className="text-xl font-black text-gray-900">{feedbackAnalytics?.overall?.avgFood ?? "-"} <span className="text-sm font-medium text-gray-400">/ 5.0</span></h4>
                                       <p className="text-[11px] text-gray-500 font-bold mt-0.5">Weakest: {feedbackAnalytics?.overall?.weakestDimension?.label ?? "-"}</p>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500"><Activity className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Avg Bill Size <PageHelp section="bill"/></p>
                                       <h4 className="text-xl font-black text-gray-900">₹{dashboardData.summary?.avgBillSize.toFixed(0)}</h4>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500"><Award className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Redemptions <PageHelp section="redemptions"/></p>
                                       <h4 className="text-xl font-black text-gray-900">{dashboardData.summary?.totalRedemptions} <span className="text-sm font-medium text-gray-400">total</span></h4>
                                   </div>
                               </div>
                           </div>

                           {/* BOTTOM ROW: Charts */}
                           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                               
                               {/* Customer Analytics (Inspiration: Large Area Chart) */}
                               <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100">
                                   <h3 className="text-lg font-bold mb-6 text-gray-900">Visit Analytics (Last 30 Days) <PageHelp section="visits"/></h3>
                                   <div className="h-[300px] w-full">
                                       <ResponsiveContainer width="100%" height="100%">
                                           <AreaChart data={dashboardData.trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                               <defs>
                                                   <linearGradient id="colorReturning" x1="0" y1="0" x2="0" y2="1">
                                                       <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                                                       <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                                                   </linearGradient>
                                                   <linearGradient id="colorNew" x1="0" y1="0" x2="0" y2="1">
                                                       <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                                                       <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                                   </linearGradient>
                                               </defs>
                                               <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#9ca3af'}} tickMargin={10} minTickGap={30} />
                                               <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#9ca3af'}} />
                                               <CartesianGrid vertical={false} stroke="#f3f4f6" strokeDasharray="3 3" />
                                               <Tooltip 
                                                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)' }}
                                                  labelStyle={{ fontWeight: 'bold', color: '#374151', marginBottom: '8px' }}
                                               />
                                               <Legend verticalAlign="top" height={36} iconType="circle" />
                                               <Area type="monotone" name="Returning Visits" dataKey="returningVisits" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorReturning)" />
                                               <Area type="monotone" name="New Customer Visits" dataKey="newVisits" stroke="#f59e0b" strokeWidth={3} fillOpacity={1} fill="url(#colorNew)" />
                                           </AreaChart>
                                       </ResponsiveContainer>
                                   </div>
                               </div>

                               {/* Tier Breakdown */}
                               <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100 flex flex-col">
                                   <h3 className="text-lg font-bold mb-2 text-gray-900">Tier Distribution <PageHelp section="tier-mix"/></h3>
                                   <p className="text-sm text-gray-500 mb-6">Percentage of members per loyalty tier.</p>
                                   <div className="flex-1 min-h-[250px] relative">
                                       <ResponsiveContainer width="100%" height="100%">
                                           <PieChart>
                                               <Pie
                                                   data={dashboardData.tierBreakdown}
                                                   cx="50%"
                                                   cy="50%"
                                                   innerRadius={60}
                                                   outerRadius={90}
                                                   paddingAngle={2}
                                                   dataKey="count"
                                                   nameKey="tierName"
                                                   stroke="none"
                                               >
                                                   {dashboardData.tierBreakdown?.map((entry: any, index: number) => {
                                                       const COLORS = ['#94a3b8', '#fbbf24', '#818cf8', '#2dd4bf']; // Silver, Gold, Platinum/Blue, etc.
                                                       return <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                   })}
                                               </Pie>
                                               <Tooltip 
                                                  formatter={(value: any, name: any, props: any) => [`${value} members (${props.payload.percentage.toFixed(1)}%)`, name]}
                                                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 15px rgb(0 0 0 / 0.1)' }}
                                               />
                                           </PieChart>
                                       </ResponsiveContainer>
                                       {/* Centered Total inside donut */}
                                       <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                           <span className="text-3xl font-black text-gray-900">{dashboardData.summary?.totalMembers}</span>
                                           <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total</span>
                                       </div>
                                   </div>
                                   
                                   {/* Custom Legend */}
                                   <div className="mt-4 grid grid-cols-2 gap-2">
                                       {dashboardData.tierBreakdown?.map((entry: any, index: number) => {
                                            const COLORS = ['#94a3b8', '#fbbf24', '#818cf8', '#2dd4bf'];
                                            return (
                                                <div key={index} className="flex items-center gap-2 text-sm font-medium text-gray-600">
                                                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                                                    {entry.tierName}
                                                </div>
                                            )
                                       })}
                                   </div>
                               </div>

                           </div>

                       </div>
                   )}

                  {activeTab === "feedback" && (
                    <div className="animate-in fade-in duration-300 space-y-6">
                      <Cases pin={sessionPin}/><Retention pin={sessionPin} mode="menu" cafe={restaurantId}/>
                      {/* Feedback bonus settings */}
                      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
                        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                          <div>
                            <h3 className="text-lg font-bold text-gray-900">Feedback rewards <PageHelp section="feedback-rewards"/></h3>
                            <p className="text-sm text-gray-500 mt-1">
                              Customers earn points when they submit feedback. Set the points awarded for each feedback type.
                            </p>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                            <div>
                              <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-2">Normal feedback</p>
                              <input
                                type="number"
                                min={0}
                                className="h-11 w-40 bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                                value={feedbackNormalBonusInput}
                                onChange={(e) => setFeedbackNormalBonusInput(Number(e.target.value))}
                                disabled={feedbackSettingsLoading || feedbackSettingsSaving}
                              />
                            </div>
                            <div>
                              <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-2">Enhanced feedback</p>
                              <input
                                type="number"
                                min={0}
                                className="h-11 w-40 bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                                value={feedbackEnhancedBonusInput}
                                onChange={(e) => setFeedbackEnhancedBonusInput(Number(e.target.value))}
                                disabled={feedbackSettingsLoading || feedbackSettingsSaving}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!sessionPin) return
                                setFeedbackSettingsSaving(true)
                                setFeedbackSettingsError(null)
                                try {
                                  const res = await fetch(
                                    `/api/dashboard/${restaurantId}/feedback-settings?pin=${encodeURIComponent(sessionPin)}`,
                                    {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({
                                        normalFeedbackBonusPoints: feedbackNormalBonusInput,
                                        enhancedFeedbackBonusPoints: feedbackEnhancedBonusInput,
                                      }),
                                    }
                                  )
                                  const json = await res.json()
                                  if (res.ok && json.success) {
                                    setFeedbackSettings(json.settings); saved(true);setTimeout(()=>saved(false),2500)
                                  } else {
                                    setFeedbackSettingsError(json?.error ?? "Failed to save settings.")
                                  }
                                } catch (e) {
                                  setFeedbackSettingsError("Network error while saving settings.")
                                } finally {
                                  setFeedbackSettingsSaving(false)
                                }
                              }}
                              disabled={!feedbackSettings || feedbackSettingsLoading || feedbackSettingsSaving}
                              className="h-11 px-5 rounded-xl bg-gray-900 text-white font-black text-sm hover:bg-black active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {feedbackSettingsSaving ? "Saving..." : settingsSaved?"Saved ✓":"Save"}
                            </button>
                          </div>
                        </div>

                        {feedbackSettingsLoading && <p className="mt-3 text-xs text-gray-500 font-bold">Loading…</p>}
                        {feedbackSettingsError && <p className="mt-3 text-red-600 text-sm font-bold">{feedbackSettingsError}</p>}
                      </div>

                      {/* Filters */}
                      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
                        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                            <div className="min-w-[180px]">
                              <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-2">Time window <PageHelp section="time-window"/></p>
                              <select
                                value={feedbackRangeDays}
                                onChange={(e) => setFeedbackRangeDays(Number(e.target.value))}
                                className="h-11 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                              >
                                {[30, 60, 90, 120].map((d) => (
                                  <option key={d} value={d}>
                                    Last {d} days
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="min-w-[180px]">
                              <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-2">Min mentions <PageHelp section="mentions"/></p>
                              <input
                                type="number"
                                min={1}
                                max={25}
                                value={feedbackMinMentions}
                                onChange={(e) => setFeedbackMinMentions(Number(e.target.value))}
                                className="h-11 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                              />
                            </div>

                            <div className="min-w-[220px]">
                              <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-2">Segment (optional) <PageHelp section="segment-filter"/></p>
                              <select
                                value={feedbackSegmentFilter}
                                onChange={(e) => setFeedbackSegmentFilter(e.target.value)}
                                className="h-11 w-full bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                              >
                                <option value="All">All segments</option>
                                {(dashboardData?.segments?.rfm ?? []).map((s: { name: string }) => (
                                  <option key={s.name} value={s.name}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition-colors"
                              onMouseEnter={(e) =>
                                openTip(
                                  e,
                                  "Method: Food-first + explicit issue (Enhanced)",
                                  "A dish is categorized using a Food-first rule: (1) avg Food rating when mentioned, (2) Food trend vs the previous window, and (3) the minimum mentions threshold. If a customer submitted Enhanced feedback and marked the dish as an issue, it is flagged as Needs attention.",
                                  "left"
                                )
                              }
                              onMouseLeave={closeTip}
                            >
                              <Info className="w-4 h-4 text-gray-500" />
                              <span className="text-xs font-black text-gray-700">Method</span>
                            </button>

                            <button
                              type="button"
                              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition-colors"
                              onClick={async () => {
                                if (!sessionPin) return
                                setFeedbackFeedOpen(true)

                                setFeedbackFeedData(null)
                                setFeedbackFeedLoading(true)
                                setFeedbackFeedError(null)
                                try {
                                  const res = await fetch(
                                    `/api/dashboard/${restaurantId}/feedback/raw?pin=${encodeURIComponent(
                                      sessionPin
                                    )}&rangeDays=${encodeURIComponent(String(feedbackRangeDays))}`
                                  )
                                  const json = await res.json()
                                  if (res.ok && json.success) setFeedbackFeedData(json.customers ?? [])
                                  else setFeedbackFeedError(json?.error ?? "Failed to load feedback feed.")
                                } catch (e) {
                                  setFeedbackFeedError("Network error while loading feedback feed.")
                                } finally {
                                  setFeedbackFeedLoading(false)
                                }
                              }}
                            >
                              <span className="text-xs font-black text-gray-700">Raw submissions</span>
                            </button>
                          </div>
                        </div>

                        {feedbackAnalyticsError && (
                          <p className="mt-3 text-red-600 text-sm font-bold">{feedbackAnalyticsError}</p>
                        )}
                      </div>

                      {/* Loading / empty states */}
                      {feedbackAnalyticsLoading && (
                        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                          <p className="text-sm font-bold text-gray-700">Loading dish insights…</p>
                        </div>
                      )}

                      {!feedbackAnalyticsLoading && feedbackAnalytics && feedbackAnalytics.overall?.avgOverall == null && (
                        <section className="rounded-2xl border border-gray-200 bg-white p-7">
                          <h3 className="font-bold text-lg">No feedback for these filters</h3>
                          <p className="mt-2 text-gray-600">Try a wider time window or select All segments. To add a rating, switch to the customer wallet and review a visit under History.</p>
                        </section>
                      )}
                      {!feedbackAnalyticsLoading && feedbackAnalytics && feedbackAnalytics.overall?.avgOverall != null && (
                        <>
                          {/* KPI Row */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm min-h-[140px]">
                              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Avg Overall <PageHelp section="overall"/></p>
                              <p className="text-3xl font-black text-gray-900 mt-2 tabular-nums">
                                {feedbackAnalytics.overall?.avgOverall ?? "-"}
                              </p>
                              <p className="text-sm text-gray-500 font-medium mt-1">
                                Feedback rate:{" "}
                                <span className="font-black text-gray-900">{feedbackAnalytics.overall?.responseRate?.toFixed(1) ?? "-"}%</span>
                              </p>
                            </div>

                            <div className="bg-amber-50 rounded-2xl p-5 border border-amber-200/60 shadow-sm min-h-[140px]">
                              <p className="text-xs font-black text-amber-900 uppercase tracking-wider">Lowest rating · recent visits <PageHelp section="rating-low"/></p>
                              <p className="text-xl font-black text-amber-950 mt-2">
                                {feedbackAnalytics.overall?.weakestDimension?.label ?? "No recent ratings"}
                              </p>
                              <p className="text-sm text-amber-950/80 font-medium mt-1">
                                Avg:{" "}
                                <span className="font-black text-amber-950">
                                  {feedbackAnalytics.overall?.weakestDimension?.avg ?? "-"}
                                </span>{" "}
                                / 5
                              </p>
                              <p className="text-xs text-amber-950/70 font-medium mt-1">
                                Δ vs previous: {feedbackAnalytics.overall?.weakestDimensionDelta?.avgDelta ?? "-"}
                              </p>
                            </div>

                            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm min-h-[140px]">
                              <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Dish count <PageHelp section="dish-count"/></p>
                              <p className="text-3xl font-black text-gray-900 mt-2 tabular-nums">
                                {feedbackAnalytics.dishes?.length ?? 0}
                              </p>
                              <p className="text-sm text-gray-500 font-medium mt-1">
                                Showing top mentions for dish insights.
                              </p>
                            </div>
                          </div>

                          {/* Charts + Quick Picks */}
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100">
                              <div className="flex items-start justify-between gap-4 mb-4">
                                <div>
                                  <h3 className="text-lg font-bold text-gray-900">Overall rating trend <PageHelp section="overall-trend"/></h3>
                                  <p className="text-sm text-gray-500 mt-1">Average overall rating across feedback submissions.</p>
                                </div>
                              </div>
                              <div className="h-[260px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={feedbackAnalytics.overall?.trendSeries ?? []} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                                    <defs>
                                      <linearGradient id="dishTrendFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                      </linearGradient>
                                    </defs>
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#9ca3af" }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#9ca3af" }} domain={[0, 5]} allowDecimals={false} />
                                    <CartesianGrid vertical={false} stroke="#f3f4f6" strokeDasharray="3 3" />
                                    <Tooltip
                                      contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px -5px rgb(0 0 0 / 0.1)" }}
                                      formatter={(value: any) => [`${value ?? "-"}`, "Avg overall"]}
                                      labelFormatter={(label: any) => `Snapshot: ${label}`}
                                    />
                                    <Area type="monotone" dot={{r:4}} name="Avg overall" dataKey="avgOverall" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#dishTrendFill)" />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </div>
                            </div>

                            <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100 flex flex-col">
                              <h3 className="text-lg font-bold text-gray-900 mb-3">Quick picks <PageHelp section="quick-picks"/></h3>

                              <div className="space-y-6">
                                {(() => {
                                  const needs = (feedbackAnalytics.dishes ?? []).filter((d: any) => d.status === "Needs attention").slice(0, 4)
                                  const promos = (feedbackAnalytics.dishes ?? []).filter((d: any) => d.status === "Promote").slice(0, 4)
                                  return (
                                    <>
                                      <div>
                                        <p className="text-sm font-black text-red-700">Needs attention</p>
                                        {needs.length === 0 ? (
                                          <p className="text-sm text-gray-500 mt-2">No strong issues detected.</p>
                                        ) : (
                                          <div className="space-y-2 mt-3">
                                            {needs.map((d: any) => (
                                              <button
                                                key={d.id}
                                                type="button"
                                                onClick={() => {
                                                  setDishDetail(d)
                                                  setDishDetailOpen(true)
                                                }}
                                                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl bg-red-50/50 hover:bg-red-50 transition-colors"
                                              >
                                                <span className="font-bold text-gray-900 text-sm">{d.name}</span>
                                                <span className="text-xs font-black text-red-700">{d.foodAvgWhenMentioned ?? "-"}/5</span>
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </div>

                                      <div>
                                        <p className="text-sm font-black text-emerald-700">Promote</p>
                                        {promos.length === 0 ? (
                                          <p className="text-sm text-gray-500 mt-2">No promo candidates yet.</p>
                                        ) : (
                                          <div className="space-y-2 mt-3">
                                            {promos.map((d: any) => (
                                              <button
                                                key={d.id}
                                                type="button"
                                                onClick={() => {
                                                  setDishDetail(d)
                                                  setDishDetailOpen(true)
                                                }}
                                                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl bg-emerald-50/60 hover:bg-emerald-50 transition-colors"
                                              >
                                                <span className="font-bold text-gray-900 text-sm">{d.name}</span>
                                                <span className="text-xs font-black text-emerald-700">{d.foodAvgWhenMentioned ?? "-"}/5</span>
                                              </button>
                                            ))}
                                          </div>
                                        )}
                                      </div>

                                      <div>
                                        <p className="text-sm font-black text-amber-700">Mixed (favorite but weak)</p>
                                        {(() => {
                                          const mixed = (feedbackAnalytics.dishes ?? []).filter((d: any) => d.status === "Mixed").slice(0, 4)
                                          return mixed.length === 0 ? (
                                            <p className="text-sm text-gray-500 mt-2">No mixed signals yet.</p>
                                          ) : (
                                            <div className="space-y-2 mt-3">
                                              {mixed.map((d: any) => (
                                                <button
                                                  key={d.id}
                                                  type="button"
                                                  onClick={() => {
                                                    setDishDetail(d)
                                                    setDishDetailOpen(true)
                                                  }}
                                                  className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl bg-amber-50/60 hover:bg-amber-50 transition-colors"
                                                >
                                                  <span className="font-bold text-gray-900 text-sm">{d.name}</span>
                                                  <span className="text-xs font-black text-amber-700">{d.foodAvgWhenMentioned ?? "-"}/5</span>
                                                </button>
                                              ))}
                                            </div>
                                          )
                                        })()}
                                      </div>
                                    </>
                                  )
                                })()}
                              </div>
                            </div>
                          </div>

                          {/* Dish Insights Table */}
                          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                            <div className="flex items-start justify-between gap-4 mb-4">
                              <div>
                                <h3 className="text-lg font-bold text-gray-900">Dish insights <PageHelp section="dish-insights"/></h3>
                                <p className="text-sm text-gray-500 mt-1">Click a dish to see why it was flagged and how it changes over time.</p>
                              </div>
                            </div>

                            {/* Mobile: card list */}
                            <div className="md:hidden space-y-3">
                              {(feedbackAnalytics.dishes ?? []).length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 p-6 text-center">
                                  <p className="text-sm font-bold text-gray-600">No dish insights for this window yet.</p>
                                </div>
                              ) : (
                                (feedbackAnalytics.dishes ?? []).map((d: any) => {
                                  const status = d.status as string
                                  const pill =
                                    status === "Promote"
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : status === "Needs attention"
                                        ? "bg-red-50 text-red-700 border-red-200"
                                        : status === "Mixed"
                                          ? "bg-amber-50 text-amber-800 border-amber-200"
                                          : status === "Monitor"
                                            ? "bg-blue-50 text-blue-700 border-blue-200"
                                            : "bg-gray-50 text-gray-700 border-gray-200"

                                  return (
                                    <button
                                      key={d.id}
                                      type="button"
                                      onClick={() => {
                                        setDishDetail(d)
                                        setDishDetailOpen(true)
                                      }}
                                      className="w-full text-left rounded-2xl border border-gray-100 bg-white p-4 shadow-sm active:scale-[0.99] transition-transform"
                                    >
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="font-black text-gray-900 truncate">{d.name}</p>
                                          <p className="text-xs text-gray-500 font-bold mt-0.5 truncate">{d.category ?? "-"}</p>
                                        </div>
                                        <span className={`shrink-0 inline-flex items-center px-3 py-1 rounded-full border text-xs font-black ${pill}`}>
                                          {status}
                                        </span>
                                      </div>

                                      <div className="mt-3 grid grid-cols-3 gap-2">
                                        <div className="bg-gray-50 border border-gray-100 rounded-xl p-2">
                                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Mentions</p>
                                          <p className="text-sm font-black text-gray-900 tabular-nums">{d.mentions ?? "-"}</p>
                                        </div>
                                        <div className="bg-gray-50 border border-gray-100 rounded-xl p-2">
                                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Avg Food</p>
                                          <p className="text-sm font-black text-gray-900 tabular-nums">{d.foodAvgWhenMentioned ?? "-"}</p>
                                        </div>
                                        <div className="bg-gray-50 border border-gray-100 rounded-xl p-2">
                                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Δ Food</p>
                                          <p className="text-sm font-black text-gray-900 tabular-nums">
                                            {d.foodDeltaWhenMentioned == null ? "-" : `${d.foodDeltaWhenMentioned > 0 ? "+" : ""}${d.foodDeltaWhenMentioned}`}
                                          </p>
                                        </div>
                                      </div>

                                      <p className="mt-3 text-xs text-gray-700 font-bold line-clamp-2">{d.statusReason ?? "-"}</p>
                                    </button>
                                  )
                                })
                              )}
                            </div>

                            {/* Desktop: table */}
                            <div className="hidden md:block overflow-x-auto">
                              <table className="w-full min-w-[860px] border-collapse text-left">
                                <thead className="sticky top-0 z-10 bg-gray-50 text-gray-500 text-xs uppercase font-bold tracking-wider border-b border-gray-100">
                                  <tr>
                                    <th className="px-4 py-3">Dish</th>
                                    <th className="px-4 py-3 text-center">Status</th>
                                    <th className="px-4 py-3 text-right">Mentions</th>
                                    <th className="px-4 py-3 text-right">Avg Food</th>
                                    <th className="px-4 py-3 text-right">Why flagged</th>
                                    <th className="px-4 py-3 text-right">Δ Food (trend)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(feedbackAnalytics.dishes ?? []).map((d: any) => {
                                    const status = d.status as string
                                    const pill =
                                      status === "Promote"
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                        : status === "Needs attention"
                                          ? "bg-red-50 text-red-700 border-red-200"
                                          : status === "Mixed"
                                            ? "bg-amber-50 text-amber-800 border-amber-200"
                                          : status === "Monitor"
                                            ? "bg-blue-50 text-blue-700 border-blue-200"
                                            : "bg-gray-50 text-gray-700 border-gray-200"

                                    return (
                                      <tr key={d.id} className="border-b border-gray-100 hover:bg-gray-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setDishDetail(d)
                                              setDishDetailOpen(true)
                                            }}
                                            className="text-left w-full flex items-start gap-3"
                                          >
                                            <span
                                              className="w-2.5 h-2.5 rounded-full mt-2"
                                              style={{
                                                backgroundColor:
                                                  status === "Promote"
                                                    ? "#10B981"
                                                    : status === "Needs attention"
                                                      ? "#EF4444"
                                                      : status === "Mixed"
                                                        ? "#F59E0B"
                                                        : status === "Monitor"
                                                          ? "#3B82F6"
                                                          : "#6B7280",
                                              }}
                                            />
                                            <div>
                                              <p className="font-bold text-gray-900">{d.name}</p>
                                              <p className="text-xs text-gray-500 mt-0.5">{d.category ?? "-"}</p>
                                            </div>
                                          </button>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                          <span className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-black ${pill}`}>
                                            {status}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-black text-gray-900">{d.mentions}</td>
                                        <td className="px-4 py-3 text-right font-black text-gray-900">{d.foodAvgWhenMentioned ?? "-"}</td>
                                        <td className="px-4 py-3 text-right">
                                          <span className="text-xs font-bold text-gray-900">
                                            <span className="line-clamp-2 inline-block max-w-[240px]">{d.statusReason ?? "-"}</span>
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-black text-gray-900">
                                          {d.foodDeltaWhenMentioned == null ? "-" : `${d.foodDeltaWhenMentioned > 0 ? "+" : ""}${d.foodDeltaWhenMentioned}`}
                                        </td>
                                      </tr>
                                    )
                                  })}
                                  {(feedbackAnalytics.dishes ?? []).length === 0 && (
                                    <tr>
                                      <td colSpan={6} className="px-4 py-8 text-center text-gray-500 font-bold">
                                        No dish insights for this window yet.
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          {/* Drill-down Modal */}
                          {dishDetailOpen && dishDetail && (
                            <div
                              className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4"
                              onClick={() => {
                                setDishDetailOpen(false)
                                setDishDetail(null)
                              }}
                            >
                              <div
                                className="bg-white rounded-3xl p-6 w-full max-w-3xl border border-gray-200 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] max-h-[85vh] overflow-y-auto"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div>
                                    <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Dish</p>
                                    <h3 className="text-2xl font-black text-gray-900 mt-1">{dishDetail.name}</h3>
                                    <p className="text-sm text-gray-500 mt-1">{dishDetail.category ?? "-"}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDishDetailOpen(false)
                                      setDishDetail(null)
                                    }}
                                    className="px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                                  >
                                    Close
                                  </button>
                                </div>

                                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                    <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Status</p>
                                    <p className="text-sm font-black text-gray-900 mt-1">{dishDetail.status}</p>
                                      <p className="text-xs text-gray-500 mt-2">
                                        Food avg:{" "}
                                        <span className="font-black text-gray-900">
                                          {dishDetail.foodAvgWhenMentioned == null ? "-" : `${dishDetail.foodAvgWhenMentioned}/5`}
                                        </span>
                                      </p>
                                  </div>
                                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                    <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Mentions</p>
                                    <p className="text-sm font-black text-gray-900 mt-1">{dishDetail.mentions}</p>
                                  </div>
                                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                                      <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Trend Δ Food</p>
                                    <p className="text-sm font-black text-gray-900 mt-1">
                                        {dishDetail.foodDeltaWhenMentioned == null
                                        ? "-"
                                          : `${dishDetail.foodDeltaWhenMentioned > 0 ? "+" : ""}${dishDetail.foodDeltaWhenMentioned}`}
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-5 bg-white rounded-2xl border border-gray-100 p-4">
                                  <p className="text-xs font-black text-gray-500 uppercase tracking-wider">Why flagged</p>
                                  <p className="text-sm font-bold text-gray-900 mt-1">{dishDetail.statusReason ?? "-"}</p>
                                </div>

                                <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                                  <div>
                                    <h4 className="text-sm font-black text-gray-900 mb-2">Rating distribution (when mentioned) <PageHelp section="rating-dist"/></h4>
                                    <div className="flex items-end gap-2 h-[120px]">
                                      {(() => {
                                        const dist = dishDetail.ratingDistributionWhenMentioned ?? []
                                        const max = Math.max(1, ...dist.map((x: any) => x.count ?? 0))
                                        return [1, 2, 3, 4, 5].map((stars) => {
                                          const row = dist.find((x: any) => x.stars === stars)
                                          const count = row?.count ?? 0
                                          return (
                                            <div key={stars} className="flex-1 flex flex-col items-center">
                                              <div
                                                className="w-full rounded-xl bg-gray-100 border border-gray-200 flex items-end overflow-hidden"
                                                style={{ height: `${Math.round((count / max) * 96)}px` }}
                                              >
                                                <div className="w-full rounded-none bg-emerald-500/90" style={{ height: "100%" }} />
                                              </div>
                                              <p className="text-[11px] text-gray-500 font-black mt-2">{stars}</p>
                                            </div>
                                          )
                                        })
                                      })()}
                                    </div>
                                  </div>

                                  <div>
                                    <h4 className="text-sm font-black text-gray-900 mb-2">Weakest driver <PageHelp section="driver"/></h4>
                                    <div className="flex flex-wrap gap-2">
                                      {(dishDetail.dimensionAverages ?? []).map((x: any) => (
                                        <span key={x.key} className="inline-flex items-center px-3 py-1 rounded-full border border-gray-200 bg-white text-xs font-black text-gray-800">
                                          {x.label}: {x.avg ?? "-"}
                                        </span>
                                      ))}
                                    </div>
                                    <p className="text-sm text-gray-500 mt-3">
                                      Weakest: <span className="font-black text-gray-900">{dishDetail.weakestDimension?.label ?? "-"}</span>
                                      {" "}({dishDetail.weakestDimension?.avg ?? "-"}/5)
                                    </p>
                                  </div>
                                </div>

                                <div className="mt-6">
                                  <h4 className="text-sm font-black text-gray-900 mb-2">Dish trend <PageHelp section="dish-trend"/></h4>
                                  <div className="h-[240px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                      <AreaChart
                                        data={dishDetail.trendSeries ?? []}
                                        margin={{ top: 8, right: 10, left: 0, bottom: 0 }}
                                      >
                                        <defs>
                                          <linearGradient id="dishDetailFill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                          </linearGradient>
                                        </defs>
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#9ca3af" }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#9ca3af" }} domain={[0, 5]} allowDecimals={false} />
                                        <CartesianGrid vertical={false} stroke="#f3f4f6" strokeDasharray="3 3" />
                                        <Tooltip
                                          contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px -5px rgb(0 0 0 / 0.1)" }}
                                          formatter={(value: any) => [`${value ?? "-"}`, "Avg overall (dish)"]}
                                          labelFormatter={(label: any) => `Snapshot: ${label}`}
                                        />
                                        <Area
                                          type="monotone"
                                          name="Avg overall when mentioned"
                                          dataKey="avgOverallWhenMentioned"
                                          stroke="#10B981"
                                          strokeWidth={3}
                                          fillOpacity={1}
                                          fill="url(#dishDetailFill)"
                                        />
                                      </AreaChart>
                                    </ResponsiveContainer>
                                  </div>
                                </div>

                                {/* Raw examples for drill-down */}
                                <div className="mt-6">
                                  <h4 className="text-sm font-black text-gray-900 mb-2">Recent submissions <PageHelp section="recent-reviews"/></h4>
                                  <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                                    {(dishDetail.sampleEvents ?? []).length === 0 ? (
                                      <p className="text-sm text-gray-500">No recent submissions found for this dish.</p>
                                    ) : (
                                      (dishDetail.sampleEvents ?? []).map((ev: any, idx: number) => (
                                        <div
                                          key={`${ev.transactionId}_${idx}`}
                                          className="flex items-start justify-between gap-3 p-3 rounded-2xl border border-gray-100 bg-gray-50/50"
                                        >
                                          <div>
                                            <p className="text-xs font-black text-gray-500 uppercase tracking-wider">{ev.createdAt}</p>
                                            <p className="text-sm font-black text-gray-900">Overall: {ev.overallRating}/5</p>
                                            <p className="text-xs text-gray-600 mt-1">
                                              Food {ev.ratings?.food ?? "-"} · Service {ev.ratings?.service ?? "-"} · Ambience{" "}
                                              {ev.ratings?.ambience ?? "-"} · Value {ev.ratings?.value ?? "-"}
                                            </p>
                                            <p className="text-[11px] text-gray-500 mt-2 font-bold">
                                              {ev.feedbackMode === "ENHANCED" ? "Enhanced" : "Normal"} · Issue dishes: {(ev.issueDishIds ?? []).length}
                                            </p>
                                          </div>
                                          <div className="text-right">
                                            <p className="text-[11px] font-bold text-gray-500">Selected dishes</p>
                                            <p className="text-xs font-black text-gray-900 mt-1">
                                              {(ev.favoriteDishIds ?? []).length > 0 ? `${ev.favoriteDishIds.length} dish(s)` : "-"}
                                            </p>
                                            <p className="text-[11px] font-bold text-gray-500 mt-2">Micro details</p>
                                            <p className="text-xs font-black text-gray-900 mt-1">
                                              {Object.values(ev.microIssues ?? {}).reduce(
                                                (acc: number, v: any) => acc + (Array.isArray(v) ? v.length : 0),
                                                0
                                              ) || 0}
                                            </p>
                                          </div>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      {/* Raw feedback feed modal */}
                      {feedbackFeedOpen && (
                        <div
                          className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4"
                          onClick={() => setFeedbackFeedOpen(false)}
                        >
                          <div
                            className="bg-white rounded-3xl p-6 w-full max-w-4xl border border-gray-200 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] max-h-[85vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Feedback feed</p>
                                <h3 className="text-2xl font-black text-gray-900 mt-1">Raw submissions <PageHelp section="raw-reviews"/></h3>
                                <p className="text-sm text-gray-500 mt-1">
                                  Every feedback entry customers submitted in the selected time window.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setFeedbackFeedOpen(false)}
                                className="px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                              >
                                Close
                              </button>
                            </div>

                            {feedbackFeedLoading && (
                              <p className="mt-6 text-sm font-bold text-gray-700">Loading feedback feed…</p>
                            )}
                            {feedbackFeedError && (
                              <p className="mt-6 text-red-600 text-sm font-bold">{feedbackFeedError}</p>
                            )}

                            {!feedbackFeedLoading && !feedbackFeedError && (
                              <>
                                {((feedbackFeedData ?? []) as any[]).length === 0 ? (
                                  <p className="mt-6 text-sm text-gray-500 font-bold">No feedback found in this window.</p>
                                ) : (
                                  <div className="mt-6 space-y-4">
                                    {(feedbackFeedData ?? []).map((c: any) => (
                                      <div key={c.membershipId} className="bg-gray-50/50 border border-gray-100 rounded-2xl p-4">
                                        <div className="flex items-start justify-between gap-3 mb-3">
                                          <div>
                                            <p className="text-sm font-black text-gray-900">
                                              {c.customerName ?? "Customer"}{" "}
                                              <span className="text-xs font-bold text-gray-500">({c.membershipId})</span>
                                            </p>
                                            <p className="text-xs text-gray-500 font-bold mt-1">{(c.submissions ?? []).length} submission(s)</p>
                                          </div>
                                        </div>

                                        <div className="space-y-2">
                                          {(c.submissions ?? []).map((s: any) => (
                                            <div key={s.transactionId} className="bg-white rounded-2xl border border-gray-100 p-4">
                                              <div className="flex items-start justify-between gap-4">
                                                <div>
                                                  <p className="text-xs font-black text-gray-500 uppercase tracking-wider">{s.createdAt}</p>
                                                  <p className="text-sm font-black text-gray-900 mt-1">
                                                    {s.feedbackMode === "ENHANCED" ? "Enhanced" : "Normal"} feedback
                                                  </p>
                                                  <p className="text-xs text-gray-600 mt-1">
                                                    Food {s.ratings?.food ?? "-"} · Service {s.ratings?.service ?? "-"} · Ambience{" "}
                                                    {s.ratings?.ambience ?? "-"} · Value {s.ratings?.value ?? "-"}
                                                  </p>
                                                </div>
                                                <div className="text-right">
                                                  <p className="text-xs font-bold text-gray-500">Overall</p>
                                                  <p className="text-lg font-black text-gray-900 mt-1">{s.overallRating ?? "-"}/5</p>
                                                </div>
                                              </div>

                                              <div className="mt-3">
                                                <p className="text-[11px] font-bold text-gray-500">Favorite dishes</p>
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                  {(s.favoriteDishes ?? []).length > 0 ? (
                                                    (s.favoriteDishes ?? []).map((d: any) => (
                                                      <span
                                                        key={d.id}
                                                        className="text-xs font-black bg-red-50 text-red-800 border border-red-100 px-2 py-1 rounded-full"
                                                      >
                                                        ♥ {d.name}
                                                      </span>
                                                    ))
                                                  ) : (
                                                    <span className="text-xs font-bold text-gray-400">-</span>
                                                  )}
                                                </div>
                                              </div>

                                              {((s.issueDishes ?? []) as any[]).length > 0 && (
                                                <div className="mt-3">
                                                  <p className="text-[11px] font-bold text-gray-500">Issue dishes</p>
                                                  <div className="flex flex-wrap gap-2 mt-2">
                                                    {(s.issueDishes ?? []).map((d: any) => (
                                                      <span
                                                        key={d.id}
                                                        className="text-xs font-black bg-amber-50 text-amber-900 border border-amber-100 px-2 py-1 rounded-full"
                                                      >
                                                        ⚑ {d.name}
                                                      </span>
                                                    ))}
                                                  </div>
                                                </div>
                                              )}

                                              <div className="mt-3">
                                                <p className="text-[11px] font-bold text-gray-500">Micro-issues (raw)</p>
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                  {Object.entries(s.microIssues ?? {}).filter(([, arr]: any) => Array.isArray(arr) && arr.length > 0).length ===
                                                  0 ? (
                                                    <span className="text-xs font-bold text-gray-400">-</span>
                                                  ) : (
                                                    Object.entries(s.microIssues ?? {})
                                                      .filter(([, arr]: any) => Array.isArray(arr) && arr.length > 0)
                                                      .slice(0, 8)
                                                      .map(([dim, ids]: any) => (
                                                        <span
                                                          key={`${s.transactionId}_${dim}`}
                                                          className="text-xs font-black bg-gray-50 text-gray-800 border border-gray-200 px-2 py-1 rounded-full"
                                                        >
                                                          {dim}: {ids.join(", ")}
                                                        </span>
                                                      ))
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                   {activeTab === "customers" && (
                       <div className="space-y-6">
                           {/* KPI Strip */}
                           {(() => {
                             const ss = dashboardData?.segmentationSummary
                             const totalMem = ss?.totalMembers ?? dashboardData?.summary?.totalMembers ?? 0
                             return (
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                             <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col min-h-[140px]">
                               <p className="text-xs font-black text-gray-400 uppercase tracking-wider">Members <PageHelp section="customers-count"/></p>
                               <p className="text-3xl font-black text-gray-900 mt-2 tabular-nums">{totalMem.toLocaleString()}</p>
                               <p className="text-sm text-gray-500 font-medium mt-1">
                                 Avg Health Score:{" "}
                                 <span className={`font-black ${healthScoreColor(ss?.avgHealthScore ?? null)}`}>
                                   {ss?.avgHealthScore ?? "-"}
                                 </span>
                                 <span className="text-gray-400"> / 100</span>
                               </p>
                             </div>
                             <div className="rounded-2xl p-5 border border-amber-100/80 shadow-sm bg-gradient-to-br from-amber-50/90 to-white flex flex-col min-h-[140px]">
                               <p className="text-xs font-black text-amber-900 uppercase tracking-wider">Needs Attention + Dormant <PageHelp section="at-risk"/></p>
                               <p className="text-3xl font-black text-amber-950 mt-2 tabular-nums">{ss?.needsAttentionCount ?? 0}</p>
                               <p className="text-sm text-amber-900/85 font-medium mt-1">
                                 {totalMem > 0 ? ((ss?.needsAttentionCount ?? 0) / totalMem * 100).toFixed(0) : 0}% of your base. win-back candidates
                               </p>
                             </div>
                             <div className="rounded-2xl p-5 border border-red-100/80 shadow-sm bg-gradient-to-br from-red-50/60 to-white flex flex-col min-h-[140px]">
                               <p className="text-xs font-black text-red-800 uppercase tracking-wider">Revenue at risk (90d) <PageHelp section="risk-estimate"/></p>
                               <p className="text-3xl font-black text-red-900 mt-2 tabular-nums">
                                 ₹{(ss?.revenueAtRisk ?? 0).toLocaleString()}
                               </p>
                               <p className="text-sm text-red-800/80 font-medium mt-1">
                                 From Needs Attention + Dormant guests (last 90-day spend)
                               </p>
                             </div>
                           </div>
                             )
                           })()}

                          {/* Health Score Distribution Chart */}
                          {dashboardData?.segmentationSummary?.scoreDistribution && (
                            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                              <div className="flex items-center justify-between mb-4">
                                <div>
                                  <h4 className="text-sm font-black text-gray-900">Health Score distribution <PageHelp section="health-dist"/></h4>
                                  <p className="text-xs text-gray-500 font-medium mt-0.5">How your members are spread across engagement bands</p>
                                </div>
                              </div>

                              <div className="h-[220px]">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={dashboardData.segmentationSummary.scoreDistribution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                                    <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                                    <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                                    <Tooltip
                                      formatter={(value: any) => [`${value}`, "Members"]}
                                      labelFormatter={(label: any) => `Band: ${label}`}
                                    />
                                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                                      {(dashboardData.segmentationSummary.scoreDistribution as Array<any>).map((b) => {
                                        const fill =
                                          b.segment === "Champions"
                                            ? "#10B981" // emerald-500
                                            : b.segment === "Loyal"
                                              ? "#3B82F6" // blue-500
                                              : b.segment === "Promising"
                                                ? "#8B5CF6" // violet-500
                                                : b.segment === "Needs Attention"
                                                  ? "#F59E0B" // amber-500
                                                  : "#EF4444" // red-500
                                        return <Cell key={b.bucket} fill={fill} />
                                      })}
                                    </Bar>
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>

                              <div className="flex flex-wrap gap-3 mt-3">
                                {(dashboardData.segmentationSummary.scoreDistribution as Array<any>).map((b) => (
                                  <span key={b.bucket} className="text-[11px] font-bold text-gray-600">
                                    <span
                                      className={`inline-block w-2.5 h-2.5 rounded-full mr-1.5 ${
                                        b.segment === "Champions"
                                          ? "bg-emerald-500"
                                          : b.segment === "Loyal"
                                            ? "bg-blue-500"
                                            : b.segment === "Promising"
                                              ? "bg-violet-500"
                                              : b.segment === "Needs Attention"
                                                ? "bg-amber-500"
                                                : "bg-red-500"
                                      }`}
                                    />
                                    {b.segment}: {b.count}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Health Score trend over time */}
                          {dashboardData?.segmentationSummary?.healthScoreTrend?.points && (
                            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                              <div className="flex items-start justify-between mb-4 gap-4">
                                <div>
                                  <h4 className="text-sm font-black text-gray-900">Health Score trend over time <PageHelp section="health-trend"/></h4>
                                  <p className="text-xs text-gray-500 font-medium mt-0.5">
                                    Is engagement getting better or worse?
                                  </p>
                                </div>

                                {(() => {
                                  const ht = dashboardData?.segmentationSummary?.healthScoreTrend
                                  const direction = ht?.direction as string | undefined
                                  const deltaAvg = ht?.deltaAvg as number | null | undefined
                                  const deltaNeedsAttention = ht?.deltaNeedsAttention as number | null | undefined

                                  const cfg =
                                    direction === "improving"
                                      ? {
                                          badgeBg: "bg-emerald-50",
                                          badgeBorder: "border-emerald-100",
                                          badgeText: "text-emerald-700",
                                          dot: "bg-emerald-500",
                                          label: "Improving",
                                        }
                                      : direction === "worsening"
                                        ? {
                                            badgeBg: "bg-red-50",
                                            badgeBorder: "border-red-100",
                                            badgeText: "text-red-700",
                                            dot: "bg-red-500",
                                            label: "Worsening",
                                          }
                                        : {
                                            badgeBg: "bg-gray-50",
                                            badgeBorder: "border-gray-200",
                                            badgeText: "text-gray-700",
                                            dot: "bg-gray-500",
                                            label: "Stable",
                                          }

                                  const deltaAvgText =
                                    deltaAvg == null ? "-" : `${deltaAvg > 0 ? "+" : ""}${deltaAvg}`
                                  const deltaNeedsText =
                                    deltaNeedsAttention == null ? "-" : `${deltaNeedsAttention > 0 ? "+" : ""}${deltaNeedsAttention}`

                                  return (
                                    <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border ${cfg.badgeBorder} ${cfg.badgeBg} ${cfg.badgeText}`}>
                                      <span className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
                                      <div className="flex flex-col leading-tight">
                                        <span className="text-xs font-black">{cfg.label}</span>
                                        <span className="text-[11px] font-bold opacity-90">
                                          Δ Avg: {deltaAvgText} · Δ Needs: {deltaNeedsText}
                                        </span>
                                      </div>
                                    </div>
                                  )
                                })()}
                              </div>

                              <div className="h-[220px]">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={dashboardData.segmentationSummary.healthScoreTrend.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <defs>
                                      <linearGradient id="healthScoreTrendFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                      </linearGradient>
                                    </defs>

                                    <XAxis
                                      dataKey="date"
                                      tick={{ fontSize: 12 }}
                                      axisLine={false}
                                      tickLine={false}
                                      minTickGap={22}
                                    />
                                    <YAxis
                                      axisLine={false}
                                      tickLine={false}
                                      tick={{ fontSize: 12 }}
                                      domain={[0, 100]}
                                      allowDecimals={false}
                                    />
                                    <CartesianGrid vertical={false} stroke="#f3f4f6" strokeDasharray="3 3" />

                                    <Tooltip
                                      content={({ active, payload, label }) => {
                                        if (!active || !payload || payload.length === 0) return null
                                        const row: any = payload[0]?.payload
                                        return (
                                          <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-sm">
                                            <p className="text-xs font-bold text-gray-700">Snapshot: {label}</p>
                                            <p className="text-xs text-gray-600 mt-1">
                                              Avg Health Score:{" "}
                                              <span className="font-black text-gray-900">
                                                {row?.avgHealthScore == null ? "-" : row.avgHealthScore}
                                              </span>
                                            </p>
                                            <p className="text-xs text-gray-600">
                                              Needs Attention + Dormant:{" "}
                                              <span className="font-black text-gray-900">
                                                {row?.needsAttentionCount == null ? 0 : row.needsAttentionCount}
                                              </span>
                                            </p>
                                          </div>
                                        )
                                      }}
                                    />

                                    <Area
                                      type="monotone"
                                      dataKey="avgHealthScore"
                                      name="Avg Health Score"
                                      stroke="#10B981"
                                      strokeWidth={3}
                                      fillOpacity={1}
                                      fill="url(#healthScoreTrendFill)"
                                    />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          )}

                           <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                             <div>
                               <h3 className="text-xl font-black text-gray-900 tracking-tight">Customer segmentation <PageHelp section="segmentation"/></h3>
                               <p className="text-sm text-gray-500 font-medium mt-1">Filter, export, or send a campaign for the current audience.</p>
                             </div>
                             <div className="flex flex-wrap gap-3">
                               <button
                                 type="button"
                                 onClick={() => setSegmentCampaignOpen(v=>!v)}
                                 className="flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-white rounded-xl text-sm font-black hover:bg-primary-600 shadow-md shadow-primary-500/20"
                               >
                                 <Megaphone className="w-4 h-4" /> Segment campaign
                               </button>{segmentCampaignOpen&&<dialog open className="fixed inset-0 m-auto bg-white shadow-2xl z-[150] rounded-3xl p-4 max-w-[94vw] w-[580px] max-h-[82vh] overflow-auto"><button className="rv-link" onClick={()=>setSegmentCampaignOpen(false)}>Close ×</button><Outreach people={filteredSegmentationCustomers as any} offers={offersData} one/></dialog>}
                               <a
                                 href={exportCustomersHref}
                                 target="_blank"
                                 rel="noreferrer"
                                 className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 shadow-sm transition-all"
                               >
                                 <Download className="w-4 h-4" /> Export CSV ({filteredSegmentationCustomers.length})
                               </a>
                             </div>
                           </div>

                           {/* Filters + segment chips */}
                           {dashboardData?.segments?.rfm && (
                             <div className="mb-0 bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm">
                               <div className="flex flex-col gap-3">
                                 <div className="flex flex-wrap items-center gap-y-2 gap-x-3">
                                   <div className="flex items-center gap-2">
                                     <p className="text-xs font-black text-gray-400 uppercase tracking-wider shrink-0">Segments</p>
                                     <button
                                       type="button"
                                       onMouseEnter={(e) =>
                                         openTip(
                                           e,
                                           "Health Score segments",
                                           "Each guest gets a 0-100 Health Score from percentile-ranked recency, frequency (90d), and spend (90d). Segments map to score bands."
                                         )
                                       }
                                       onMouseLeave={closeTip}
                                       className="w-7 h-7 rounded-full bg-gray-900/5 border border-black/5 flex items-center justify-center text-gray-500 shrink-0"
                                     >
                                       <Info className="w-4 h-4" />
                                     </button>
                                   </div>
                                   <details className="group w-full sm:w-auto min-w-[200px]">
                                     <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 h-11 text-xs font-black text-gray-800 hover:bg-gray-100 transition-colors [&::-webkit-details-marker]:hidden">
                                       Segment definitions
                                       <ChevronDown className="w-3.5 h-3.5 text-gray-500 transition-transform group-open:rotate-180 shrink-0" />
                                     </summary>
                                     <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50/90 p-4 space-y-3">
                                       <p className="text-sm text-gray-700 font-medium leading-relaxed">
                                         Every guest receives a <span className="font-bold text-gray-900">Health Score (0–100)</span> based on how they rank against other guests on three dimensions:{" "}
                                         <span className="font-bold text-gray-900">recency</span>,{" "}
                                         <span className="font-bold text-gray-900">frequency</span> (visits in 90 days), and{" "}
                                         <span className="font-bold text-gray-900">spend</span> (amount in 90 days). Segments are bands of that score:
                                       </p>
                                       <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                         {SEGMENT_GUIDE.map((row) => (
                                           <div key={row.name} className="rounded-xl border border-gray-100 bg-white p-4 h-full">
                                             <div className="flex items-center justify-between mb-1.5">
                                               <p className="text-xs font-black text-primary-700 uppercase tracking-wider">{row.name}</p>
                                               <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{row.scoreRange}</span>
                                             </div>
                                             <p className="text-sm text-gray-700 font-medium leading-relaxed">{row.detail}</p>
                                           </div>
                                         ))}
                                       </div>
                                     </div>
                                   </details>
                                 </div>

                                 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-10 gap-3 items-stretch">
                                   <div className="relative xl:col-span-4 min-h-[44px]">
                                     <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                     <input
                                       value={customerQuery}
                                       onChange={(e) => setCustomerQuery(e.target.value)}
                                       placeholder="Search customer or phone"
                                       className="h-11 w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                                     />
                                   </div>
                                   <select
                                     value={segmentFilter}
                                     onChange={(e) => setSegmentFilter(e.target.value)}
                                     className="h-11 xl:col-span-3 bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                                   >
                                     <option value="All">All segments</option>
                                     {dashboardData.segments.rfm?.map((s: { name: string }) => (
                                       <option key={s.name} value={s.name}>
                                         {s.name}
                                       </option>
                                     ))}
                                   </select>
                                   <select
                                     value={sortBy}
                                     onChange={(e) => setSortBy(e.target.value as "priority" | "points" | "lifetime" | "name")}
                                     className="h-11 xl:col-span-3 bg-gray-50 border border-gray-200 rounded-xl px-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                                   >
                                     <option value="priority">Sort: Health Score</option>
                                     <option value="points">Sort: Points</option>
                                     <option value="lifetime">Sort: Lifetime</option>
                                     <option value="name">Sort: Name</option>
                                   </select>
                                 </div>

                                 <div className="flex flex-wrap items-center gap-2 gap-y-2 pt-3 border-t border-gray-100">
                                   <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider w-full sm:w-auto sm:shrink-0 sm:mr-1">
                                     Quick filters
                                   </span>
                                   <div className="flex flex-wrap gap-2 flex-1">
                                 {(() => {
                                   const totalM =
                                     dashboardData.segmentationSummary?.totalMembers ?? dashboardData.summary?.totalMembers ?? 1
                                   return (dashboardData.segments.rfm as Array<{name:string;count:number;order:number}>)
                                     .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                                     .map((s) => {
                                       const chipPct = totalM > 0 ? ((s.count / totalM) * 100).toFixed(0) : "0"
                                       const guide = SEGMENT_GUIDE.find((g) => g.name === s.name)
                                       return (
                                         <button
                                           key={s.name}
                                           type="button"
                                           onClick={() => setSegmentFilter((prev) => (prev === s.name ? "All" : s.name))}
                                           onMouseEnter={(e) => openTip(e, `${s.name} (${guide?.scoreRange ?? ""})`, guide?.detail ?? "")}
                                           onMouseLeave={closeTip}
                                           className={`px-3 py-1.5 rounded-full text-xs font-black border shadow-sm transition-all ${
                                             segmentFilter === s.name
                                               ? "bg-gray-900 text-white border-gray-900"
                                               : "bg-gray-50 text-gray-800 border-gray-200 hover:bg-gray-100"
                                           }`}
                                         >
                                           {s.name}{" "}
                                           <span className={segmentFilter === s.name ? "text-white/70" : "text-gray-500"}>
                                             · {s.count} ({chipPct}%)
                                           </span>
                                         </button>
                                       )
                                     })
                                 })()}
                                   </div>
                               </div>
                               </div>
                             </div>
                           )}

                          {/* Mobile: customer cards */}
                          <div className="md:hidden space-y-3">
                            {sortedSegmentationCustomers.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 p-6 text-center">
                                <p className="text-sm font-bold text-gray-600">No customers match your filters.</p>
                              </div>
                            ) : (
                              sortedSegmentationCustomers.map((customer: Record<string, unknown>) => {
                                const seg = String(customer.segment ?? "New")
                                const hs = customer.healthScore as number | null
                                const days = customer.daysSinceLastVisit as number | null | undefined
                                const visitUi = lastPaidVisitDisplay(days)

                                return (
                                  <div key={String(customer.id)} className="rounded-2xl border border-gray-100 bg-white shadow-sm p-4">
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <Link
                                          href={`/dashboard/${restaurantId}/customers/${customer.id}`}
                                          className="font-black text-gray-900 hover:text-primary-600 transition-colors truncate block"
                                        >
                                          {String(customer.name ?? "")}
                                        </Link>
                                        <p className="text-xs text-gray-500 font-medium tabular-nums truncate">{String(customer.phone ?? "")}</p>
                                      </div>
                                      <span className={`shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-2xl text-sm font-black ${healthScoreBg(hs)} ${healthScoreColor(hs)}`}>
                                        {hs !== null ? hs : "-"}
                                      </span>
                                    </div>

                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                      <SegmentBadge name={seg} />
                                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border border-gray-200 bg-white text-gray-800">
                                        {String(customer.tier ?? "-")}
                                      </span>
                                    </div>

                                    <div className="mt-3 grid grid-cols-2 gap-2">
                                      <div className="bg-gray-50 border border-gray-100 rounded-xl p-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Points</p>
                                        <p className="text-sm font-black text-primary-700 tabular-nums">
                                          {Number(customer.points ?? 0).toLocaleString()} <span className="text-xs font-bold text-gray-400">PTS</span>
                                        </p>
                                        <p className="text-[11px] text-gray-500 font-medium tabular-nums">
                                          Lifetime {Number(customer.lifetimePoints ?? 0).toLocaleString()}
                                        </p>
                                      </div>
                                      <div className="bg-gray-50 border border-gray-100 rounded-xl p-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Last visit</p>
                                        <p className={`text-base font-black tabular-nums ${visitUi.className}`}>{visitUi.primary}</p>
                                        {visitUi.sub && <p className="text-[11px] text-gray-400 font-medium mt-0.5">{visitUi.sub}</p>}
                                      </div>
                                    </div>

                                    <div className="mt-3 flex items-center justify-end">
                                      <Link
                                        href={`/dashboard/${restaurantId}/customers/${customer.id}`}
                                        className="inline-flex items-center gap-1 text-xs font-black text-primary-700 hover:text-primary-900"
                                      >
                                        Profile <ExternalLink className="w-3.5 h-3.5" />
                                      </Link>
                                    </div>
                                  </div>
                                )
                              })
                            )}
                          </div>

                          {/* Desktop: table */}
                          <div className="hidden md:block rounded-2xl border border-gray-100 bg-white shadow-sm overflow-x-auto">
                            <table className="w-full text-left min-w-[820px] border-collapse">
                               <thead className="sticky top-0 z-10 bg-gray-50 text-gray-500 text-xs uppercase font-bold tracking-wider border-b border-gray-100">
                                 <tr>
                                   <th className="px-5 py-3.5 align-bottom">Customer</th>
                                   <th className="px-5 py-3.5 align-bottom">Segment</th>
                                   <th className="px-5 py-3.5 align-bottom text-center">
                                     <div className="flex flex-col items-center gap-0.5">
                                       <span className="inline-flex items-center gap-1.5">
                                         Health
                                         <button
                                           type="button"
                                           className="p-0 border-0 bg-transparent"
                                           onMouseEnter={(e) =>
                                             openTip(
                                               e,
                                               "Health Score",
                                               "0-100 composite from percentile-ranked recency, frequency (90d), and spend (90d). Higher = more engaged relative to peers.",
                                               "left"
                                             )
                                           }
                                           onMouseLeave={closeTip}
                                         >
                                           <Info className="w-3.5 h-3.5 text-gray-400" />
                                         </button>
                                       </span>
                                       <span className="text-[10px] font-bold text-gray-400 normal-case tracking-normal">0–100</span>
                                     </div>
                                   </th>
                                   <th className="px-5 py-3.5 align-bottom">Tier</th>
                                   <th className="px-5 py-3.5 align-bottom">Points</th>
                                   <th className="px-5 py-3.5 text-right align-bottom">
                                     <span className="normal-case">Last visit</span>
                                   </th>
                                   <th className="px-5 py-3.5 text-right align-bottom">Actions</th>
                                 </tr>
                               </thead>
                               <tbody>
                                 {sortedSegmentationCustomers.map((customer: Record<string, unknown>) => {
                                   const seg = String(customer.segment ?? "New")
                                   const hs = customer.healthScore as number | null
                                   const days = customer.daysSinceLastVisit as number | null | undefined
                                   const visitUi = lastPaidVisitDisplay(days)
                                   return (
                                     <tr key={String(customer.id)} className="border-b border-gray-100 hover:bg-gray-50/90 transition-colors">
                                       <td className="px-5 py-3 align-top">
                                         <Link
                                           href={`/dashboard/${restaurantId}/customers/${customer.id}`}
                                           className="font-bold text-gray-900 hover:text-primary-600 transition-colors"
                                         >
                                           {String(customer.name ?? "")}
                                         </Link>
                                         <p className="text-xs text-gray-500 font-medium tabular-nums">{String(customer.phone ?? "")}</p>
                                       </td>
                                       <td className="px-5 py-3 align-top">
                                         <SegmentBadge name={seg} />
                                       </td>
                                       <td className="px-5 py-3 align-top text-center">
                                         <span className={`inline-flex items-center justify-center w-10 h-10 rounded-xl text-sm font-black ${healthScoreBg(hs)} ${healthScoreColor(hs)}`}>
                                           {hs !== null ? hs : "-"}
                                         </span>
                                       </td>
                                       <td className="px-5 py-3 align-top">
                                         <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border border-gray-200 bg-white text-gray-800">
                                           {String(customer.tier ?? "-")}
                                         </span>
                                       </td>
                                       <td className="px-5 py-3 align-top">
                                         <p className="font-black text-primary-600 tabular-nums">
                                           {Number(customer.points ?? 0).toLocaleString()}{" "}
                                           <span className="text-xs font-bold text-gray-400">PTS</span>
                                         </p>
                                         <p className="text-xs text-gray-500 font-medium tabular-nums">
                                           Lifetime {Number(customer.lifetimePoints ?? 0).toLocaleString()}
                                         </p>
                                       </td>
                                       <td className="px-5 py-3 text-right align-top">
                                         <p className={`text-lg font-black tabular-nums ${visitUi.className}`}>{visitUi.primary}</p>
                                         {visitUi.sub && (
                                           <p className="text-[11px] text-gray-400 font-medium mt-0.5">{visitUi.sub}</p>
                                         )}
                                       </td>
                                       <td className="px-5 py-3 text-right align-top">
                                         <Link
                                           href={`/dashboard/${restaurantId}/customers/${customer.id}`}
                                           className="inline-flex items-center gap-1 text-xs font-black text-primary-600 hover:text-primary-800"
                                         >
                                           Profile <ExternalLink className="w-3.5 h-3.5" />
                                         </Link>
                                       </td>
                                     </tr>
                                   )
                                 })}
                                 {sortedSegmentationCustomers.length === 0 && (
                                   <tr>
                                     <td colSpan={7} className="px-6 py-12 text-center">
                                       <p className="text-gray-700 font-bold mb-2">No customers match these filters</p>
                                       <p className="text-sm text-gray-500 font-medium mb-4">
                                         Try clearing search or widening segment filter.
                                       </p>
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setCustomerQuery("")
                                           setSegmentFilter("All")
                                         }}
                                         className="text-sm font-black text-primary-600 hover:text-primary-800"
                                       >
                                         Clear filters
                                       </button>
                                     </td>
                                   </tr>
                                 )}
                               </tbody>
                             </table>
                           </div>



                           <FixedHoverTip state={hoverTip} />
                       </div>
                   )}

                   {activeTab === "offers" && (
                     <div className="animate-in fade-in duration-300">
                       <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                         <div>
                           <h3 className="text-2xl font-black text-gray-900 tracking-tight">Voucher offers <PageHelp section="voucher-section"/></h3>
                           <p className="text-sm text-gray-500 font-medium mt-1 max-w-xl">
                             Design offers with clear rules, validity windows, and optional scarcity. customers claim a code in the app.
                           </p>
                         </div>
                         <div className="flex flex-wrap gap-2">
                           <button
                             type="button"
                             onClick={() => {
                               setOfferBuilderMode("create")
                               setOfferBuilderInitial(null)
                               setOfferBuilderOpen(true)
                             }}
                             className="flex items-center gap-2 px-5 py-3 bg-primary-500 text-white rounded-xl text-sm font-black hover:bg-primary-600 shadow-lg shadow-primary-500/25 transition-all"
                           >
                             <Plus className="w-4 h-4" /> New voucher
                           </button>
                           <button
                             type="button"
                             onClick={async () => {
                               const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
                               setOffersLoading(true)
                               try {
                                 const res = await fetch(`/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`)
                                 const json = await res.json()
                                 if (res.ok && json.success) setOffersData(json.offers ?? [])
                               } finally {
                                 setOffersLoading(false)
                               }
                             }}
                             className="flex items-center gap-2 px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 shadow-sm"
                           >
                             {offersLoading ? "Refreshing…" : "Refresh"}
                           </button>
                         </div>
                       </div>

                       <div className="grid grid-cols-1 gap-4">
                         {(offersData ?? []).length === 0 ? (
                           <div className="rounded-3xl border-2 border-dashed border-gray-200 bg-white/80 p-14 text-center">
                             <Sparkles className="w-12 h-12 text-primary-300 mx-auto mb-4" />
                             <p className="font-black text-gray-900 text-lg mb-2">No vouchers yet</p>
                             <p className="text-gray-500 font-medium text-sm mb-6 max-w-md mx-auto">
                               Create percent-off, flat discounts, free items, or bonus points. with “valid tonight” or “7 days” code windows.
                             </p>
                             <button
                               type="button"
                               onClick={() => {
                                 setOfferBuilderMode("create")
                                 setOfferBuilderInitial(null)
                                 setOfferBuilderOpen(true)
                               }}
                               className="btn-primary rounded-xl px-8 py-3 font-black"
                             >
                               Create your first voucher
                             </button>
                           </div>
                         ) : (
                           offersData.map((o: any) => {
                             const cap = o.rulesJson
                               ? (() => {
                                   try {
                                     const r = JSON.parse(o.rulesJson)
                                     return r.maxUsesTotal
                                   } catch {
                                     return null
                                   }
                                 })()
                               : null
                             const claimed = o.claimedCount ?? 0
                             const left =
                               cap != null && Number.isFinite(cap) ? Math.max(0, Number(cap) - claimed) : null
                             return (
                               <div
                                 key={o.id}
                                 className={`group rounded-3xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-all ${
                                   o.isActive
                                     ? "border-primary-100 bg-gradient-to-br from-white to-primary-50/30 shadow-[0_12px_40px_rgb(0,0,0,0.04)]"
                                     : "border-gray-100 bg-gray-50/60 opacity-80"
                                 }`}
                               >
                                 <div className="min-w-0 flex-1">
                                   <div className="flex flex-wrap items-center gap-2 mb-2">
                                     <h4 className="font-black text-lg text-gray-900 truncate">{o.name}</h4>
                                     <PageHelp section="offer-card"/>
                                     {o.isActive ? (
                                       <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
                                         Live
                                       </span>
                                     ) : (
                                       <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-gray-200 text-gray-600">
                                         Paused
                                       </span>
                                     )}
                                     {left != null && cap != null && left > 0 && (
                                       <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-200">
                                         Last {left} left
                                       </span>
                                     )}
                                   </div>
                                   {o.description && (
                                     <p className="text-sm text-gray-600 font-medium line-clamp-2">{o.description}</p>
                                   )}
                                   <p className="text-xs text-gray-400 font-bold mt-2 uppercase tracking-wider">
                                     {o.type.replace(/_/g, " ")}
                                     {o.value != null ? ` · ${o.value}` : ""}
                                     {claimed > 0 && ` · ${claimed} claims`}
                                   </p>
                                 </div>
                                 <div className="flex flex-wrap gap-2 shrink-0">
                                   <button
                                     type="button"
                                     onClick={() => {
                                       setOfferBuilderMode("edit")
                                       setOfferBuilderInitial(o)
                                       setOfferBuilderOpen(true)
                                     }}
                                     className="px-4 py-2.5 rounded-xl text-xs font-black border border-gray-200 bg-white hover:bg-gray-50"
                                   >
                                     Edit
                                   </button>
                                   <button
                                     type="button"
                                     onClick={async () => {
                                       const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
                                       const res = await fetch(`/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`, {
                                         method: "POST",
                                         headers: { "Content-Type": "application/json" },
                                         body: JSON.stringify({ duplicateFromId: o.id, name: `${o.name} (copy)` }),
                                       })
                                       const json = await res.json()
                                       if (res.ok && json.success) {
                                         setOffersData((prev: any[]) => [json.offer, ...prev])
                                       }
                                     }}
                                     className="px-4 py-2.5 rounded-xl text-xs font-black border border-primary-200 bg-primary-50 text-primary-900 hover:bg-primary-100"
                                   >
                                     Duplicate
                                   </button>
                                   <button
                                     type="button"
                                     onClick={async () => {
                                       const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
                                       const res = await fetch(`/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`, {
                                         method: "PATCH",
                                         headers: { "Content-Type": "application/json" },
                                         body: JSON.stringify({ offerId: o.id, isActive: !o.isActive }),
                                       })
                                       const json = await res.json()
                                       if (res.ok && json.success) {
                                         setOffersData((prev: any[]) => prev.map((x) => (x.id === o.id ? json.offer : x)))
                                       }
                                     }}
                                     className={`px-4 py-2.5 rounded-xl text-xs font-black border shadow-sm ${
                                       o.isActive
                                         ? "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                                         : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                                     }`}
                                   >
                                     {o.isActive ? "Pause" : "Resume"}
                                   </button>
                                 </div>
                               </div>
                             )
                           })
                         )}
                       </div>

                       <VoucherOfferBuilderModal
                         open={offerBuilderOpen}
                         onClose={() => setOfferBuilderOpen(false)}
                         restaurantId={restaurantId}
                         mode={offerBuilderMode}
                         initialOffer={offerBuilderMode === "edit" ? offerBuilderInitial : null}
                         onSaved={async () => {
                           const pin = sessionStorage.getItem(`revisit_dash_${restaurantId}`) ?? ""
                           const res = await fetch(`/api/dashboard/${restaurantId}/offers?pin=${encodeURIComponent(pin)}`)
                           const json = await res.json()
                           if (res.ok && json.success) setOffersData(json.offers ?? [])
                         }}
                       />
                     </div>
                   )}

                   {activeTab === "program" && (
                     <div className="animate-in fade-in duration-300">
                      {(() => {
                        const p = ensureProgramFormShape(programDraft, dashboardData?.restaurant)
                        const rewardOptions = rewardsState.length ? rewardsState : dashboardData?.rewards ?? []
                        const sortedTiers = [...p.tiers].sort((a, b) => a.minPoints - b.minPoints)
                        const current=buildProgramFormFromRestaurant(dashboardData?.restaurant)
                        const preview=(rule:ProgramFormState)=>{
                          const tier=[...rule.tiers].sort((a,b)=>b.minPoints-a.minPoints).find(t=>t.minPoints<=Number(sampleLifetime))
                          if(!tier||!sampleLifetime||Number(sampleLifetime)<0||Number(sampleBill)<=0||Number(sampleBill)>1000000||rule.currencyUnit<=0||rule.pointsPerCurrencyUnit<=0||tier.multiplier<=0)return "-"
                          return earn(Number(sampleBill),rule,tier.multiplier).points
                        }
                        const earnedPreview=preview(p)
                        return (
                          <>
                            <div className="flex items-center justify-between mb-6">
                              <div>
                                <h3 className="text-2xl font-black text-gray-900 tracking-tight">Program Builder <PageHelp section="program-builder"/></h3>
                                <p className="text-sm text-gray-500 font-medium mt-1">
                                  Configure loyalty rules with guided controls and live customer-facing previews.
                                </p>
                              </div>
                            </div>
                            <section className="rv-tool">
                              <h3 className="font-black text-lg">Compare earnings <PageHelp section="earn-preview"/></h3>
                              <p>Test a returning visit without saving changes. Excludes bonuses and free milestones.</p>
                              <div className="grid sm:grid-cols-2 gap-3">
                              <label>Sample bill (₹)<input type="number" min="1" max="1000000" value={sampleBill} onChange={e=>setSampleBill(e.target.value)}/></label>
                              <label>Lifetime points before visit<input type="number" min="0" value={sampleLifetime} onChange={e=>setSampleLifetime(e.target.value)}/></label>
                              </div>
                              <div className="flex flex-wrap gap-5 font-bold text-lg"><span>Current · {preview(current)} pts</span><span className="text-violet-700">Proposed · {earnedPreview} pts</span></div>
                            </section>


                            <StampEditor pin={sessionPin}/><Retention pin={sessionPin} mode="economics" cafe={restaurantId}/>
                            {programToast && (
                              <p className="text-emerald-700 text-sm font-bold bg-emerald-50 p-3 rounded-xl border border-emerald-100 mb-4">
                                {programToast}
                              </p>
                            )}
                            {programError && (
                              <p className="text-red-600 text-sm font-bold bg-red-50 p-3 rounded-xl border border-red-100 mb-4">
                                {programError}
                              </p>
                            )}

                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                              <div className="xl:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] space-y-6">
                                <section className="rounded-2xl border border-gray-100 p-4">
                                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">1) Earning rules <PageHelp section="earning-rules"/></p>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Points</label>
                                      <input
                                        type="number"
                                        value={p.pointsPerCurrencyUnit}
                                        onChange={(e) =>
                                          updateProgram((prev) => ({ ...prev, pointsPerCurrencyUnit: Number(e.target.value) }))
                                        }
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900"
                                      />
                                      {programFieldErrors.pointsPerCurrencyUnit && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.pointsPerCurrencyUnit}</p>
                                      )}
                                    </div>
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Per spend (₹)</label>
                                      <input
                                        type="number"
                                        value={p.currencyUnit}
                                        onChange={(e) => updateProgram((prev) => ({ ...prev, currencyUnit: Number(e.target.value) }))}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900"
                                      />
                                      {programFieldErrors.currencyUnit && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.currencyUnit}</p>
                                      )}
                                    </div>
                                  </div>
                                  <p className="text-xs text-gray-500 font-medium mt-2">
                                    Customers earn <span className="font-black text-gray-700">{earnedPreview}</span> points on a ₹{sampleBill} bill.
                                  </p>
                                </section>

                                <section className="rounded-2xl border border-gray-100 p-4">
                                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">2) Welcome bonus <PageHelp section="welcome"/></p>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Bonus points</label>
                                      <input
                                        type="number"
                                        value={p.welcomeBonus}
                                        onChange={(e) => updateProgram((prev) => ({ ...prev, welcomeBonus: Number(e.target.value) }))}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900"
                                      />
                                      {programFieldErrors.welcomeBonus && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.welcomeBonus}</p>
                                      )}
                                    </div>
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Expiry days (optional)</label>
                                      <input
                                        type="number"
                                        value={p.bonusExpiryDays}
                                        onChange={(e) => updateProgram((prev) => ({ ...prev, bonusExpiryDays: e.target.value }))}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900"
                                        placeholder="Blank = never"
                                      />
                                      {programFieldErrors.bonusExpiryDays && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.bonusExpiryDays}</p>
                                      )}
                                    </div>
                                  </div>
                                </section>

                                <section className="rounded-2xl border border-gray-100 p-4">
                                  <div className="flex items-center justify-between mb-3">
                                    <p className="text-xs font-black text-gray-400 uppercase tracking-wider">3) Tiers <PageHelp section="tiers"/></p>
                                    <button
                                      type="button"
                                      onClick={addTierRow}
                                      className="text-xs font-black bg-primary-50 text-primary-800 border border-primary-100 rounded-lg px-3 py-1.5"
                                    >
                                      + Add tier
                                    </button>
                                  </div>
                                  <div className="space-y-3">
                                    {p.tiers.map((tier) => (
                                      <div key={tier.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-start bg-gray-50 rounded-xl p-3 border border-gray-100">
                                        <div className="md:col-span-4">
                                          <label className="text-[11px] font-bold text-gray-500 block mb-1">Tier name</label>
                                          <input
                                            type="text"
                                            value={tier.name}
                                            onChange={(e) => patchTierRow(tier.id, { name: e.target.value })}
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-sm font-bold"
                                          />
                                          {programFieldErrors[`tier_name_${tier.id}`] && (
                                            <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors[`tier_name_${tier.id}`]}</p>
                                          )}
                                        </div>
                                        <div className="md:col-span-3">
                                          <label className="text-[11px] font-bold text-gray-500 block mb-1">Min points</label>
                                          <input
                                            type="number"
                                            value={tier.minPoints}
                                            onChange={(e) => patchTierRow(tier.id, { minPoints: Number(e.target.value) })}
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-sm font-bold"
                                          />
                                          {programFieldErrors[`tier_min_${tier.id}`] && (
                                            <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors[`tier_min_${tier.id}`]}</p>
                                          )}
                                        </div>
                                        <div className="md:col-span-3">
                                          <label className="text-[11px] font-bold text-gray-500 block mb-1">Multiplier</label>
                                          <input
                                            type="number"
                                            step="0.05"
                                            value={tier.multiplier}
                                            onChange={(e) => patchTierRow(tier.id, { multiplier: Number(e.target.value) })}
                                            className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-sm font-bold"
                                          />
                                          {programFieldErrors[`tier_mult_${tier.id}`] && (
                                            <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors[`tier_mult_${tier.id}`]}</p>
                                          )}
                                        </div>
                                        <div className="md:col-span-2 flex md:justify-end md:pt-6">
                                          <button
                                            type="button"
                                            onClick={() => removeTierRow(tier.id)}
                                            disabled={p.tiers.length <= 1}
                                            className="text-xs font-black text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2 disabled:opacity-40"
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  {programFieldErrors.tiers && <p className="text-[11px] text-red-600 font-bold mt-2">{programFieldErrors.tiers}</p>}
                                </section>

                                <section className="rounded-2xl border border-gray-100 p-4">
                                  <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">4) Milestones <PageHelp section="milestones"/></p>
                                  <label className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 mb-3">
                                    <input
                                      type="checkbox"
                                      checked={p.milestonesEnabled}
                                      onChange={(e) => updateProgram((prev) => ({ ...prev, milestonesEnabled: e.target.checked }))}
                                    />
                                    Enable visit milestones
                                  </label>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Every N visits</label>
                                      <input
                                        type="number"
                                        value={p.milestoneEvery}
                                        onChange={(e) => updateProgram((prev) => ({ ...prev, milestoneEvery: e.target.value }))}
                                        disabled={!p.milestonesEnabled}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900 disabled:opacity-50"
                                      />
                                      {programFieldErrors.milestoneEvery && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.milestoneEvery}</p>
                                      )}
                                    </div>
                                    <div>
                                      <label className="text-xs font-bold text-gray-500 block mb-1">Reward for milestone</label>
                                      <select
                                        value={p.milestoneRewardId}
                                        onChange={(e) => updateProgram((prev) => ({ ...prev, milestoneRewardId: e.target.value }))}
                                        disabled={!p.milestonesEnabled}
                                        className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-3 text-sm font-bold text-gray-900 disabled:opacity-50"
                                      >
                                        <option value="">No milestone reward</option>
                                        {rewardOptions.map((r: any) => (
                                          <option key={r.id} value={r.id}>
                                            {r.name}
                                          </option>
                                        ))}
                                      </select>
                                      {programFieldErrors.milestoneRewardId && (
                                        <p className="text-[11px] text-red-600 font-bold mt-1">{programFieldErrors.milestoneRewardId}</p>
                                      )}
                                    </div>
                                  </div>
                                </section>

                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 mt-2 border-t border-gray-100">
                                  <button
                                    type="button"
                                    onClick={resetProgramDraft}
                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-black border border-gray-200 bg-white hover:bg-gray-50"
                                    disabled={programSaving}
                                  >
                                    Reset
                                  </button>
                                  <button
                                    type="button"
                                    onClick={saveProgramDraft}
                                    className="w-full sm:w-auto btn-primary rounded-xl px-6"
                                    disabled={programSaving}
                                  >
                                    {programSaving ? "Saving..." : "Save Program"}
                                  </button>
                                </div>
                              </div>

                              <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] h-max sticky top-6">
                                <p className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">Live preview <PageHelp section="live-preview"/></p>
                                <div className="space-y-3 text-sm">
                                  <div className="rounded-xl border border-primary-100 bg-primary-50 p-3">
                                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Points earning</p>
                                    <p className="font-black text-gray-900 mt-1">
                                      ₹{sampleBill} bill earns {earnedPreview} points
                                    </p>
                                  </div>
                                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Welcome bonus</p>
                                    <p className="font-black text-gray-900 mt-1">
                                      +{p.welcomeBonus} points {p.bonusExpiryDays ? `(expires in ${p.bonusExpiryDays} days)` : "(no expiry)"}
                                    </p>
                                  </div>
                                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Tier progression</p>
                                    <ul className="mt-2 space-y-1">
                                      {sortedTiers.map((tier) => (
                                        <li key={tier.id} className="text-gray-700 font-semibold">
                                          {tier.name}: {tier.minPoints}+ at {tier.multiplier}x
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Milestones</p>
                                    <p className="font-black text-gray-900 mt-1">
                                      {p.milestonesEnabled
                                        ? `Every ${p.milestoneEvery || "?"} visits: ${
                                            rewardOptions.find((r: any) => r.id === p.milestoneRewardId)?.name ?? "Select reward"
                                          }`
                                        : "Milestones are currently off"}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </>
                        )
                      })()}
                     </div>
                   )}

                   {activeTab === "rewards" && (
                       <div className="animate-in fade-in duration-300 relative">
                           {rewardToast && (
                             <div className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50/90 px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm">
                               {rewardToast}
                             </div>
                           )}
                           {rewardToggleError && (
                             <div className="mb-4 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 shadow-sm">
                               {rewardToggleError}
                             </div>
                           )}
                           <div className="flex items-center justify-between mb-6">
                               <div>
                                 <h3 className="text-xl font-bold text-gray-900">Rewards Manager <PageHelp section="reward-manager"/></h3>
                                 <p className="text-sm text-gray-500 font-medium mt-1">Active rewards appear in the customer wallet.</p>
                               </div>
                               <button
                                 type="button"
                                 onClick={openRewardCreate}
                                 className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-xl text-sm font-bold hover:bg-primary-600 shadow-md transition-all"
                               >
                                  <Award className="w-4 h-4" /> Create Reward
                               </button>
                           </div>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <button
                                  type="button"
                                  onClick={openRewardCreate}
                                  className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-6 flex flex-col items-center justify-center text-gray-400 hover:text-primary-500 hover:border-primary-200 hover:bg-primary-50/50 transition-all min-h-[200px] text-left"
                                >
                                    <Award className="w-8 h-8 mb-2" />
                                    <p className="font-bold">Add New Reward</p>
                                </button>
                                {(rewardsState.length ? rewardsState : dashboardData?.rewards ?? []).map((reward: any) => (
                                    <div
                                      key={reward.id}
                                      className={`bg-white rounded-3xl shadow-sm border p-6 flex flex-col transition-opacity ${
                                        reward.isActive ? "border-gray-100" : "border-gray-200 opacity-75 grayscale-[0.2]"
                                      }`}
                                    >
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="p-3 bg-primary-50 text-primary-600 rounded-2xl">
                                                <Award className="w-6 h-6" />
                                            </div>
                                            {reward.isActive ? (
                                                <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-2 py-1 rounded-lg">Active</span>
                                            ) : (
                                                <span className="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-1 rounded-lg">Inactive</span>
                                            )}
                                        </div>
                                        <h4 className="font-bold text-gray-900 mb-1">{reward.name} <PageHelp section="reward-card"/></h4>
                                        <p className="text-xs text-gray-500 flex-1 mb-4 line-clamp-3">
                                          {reward.description || `Redeem for ${reward.pointsCost} pts`}
                                        </p>
                                        <div className="flex items-center justify-between pt-4 border-t border-gray-100 mb-3">
                                            <span className="font-black text-primary-600">
                                              {reward.pointsCost} <span className="text-xs font-bold text-gray-400">PTS</span>
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          <button
                                            type="button"
                                            onClick={() => openRewardEdit(reward)}
                                            className="text-sm font-bold text-primary-700 hover:text-primary-900 px-3 py-2 rounded-xl bg-primary-50 border border-primary-100"
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            disabled={rewardTogglingId === reward.id}
                                            onClick={() => toggleRewardActive(reward)}
                                            className={`text-sm font-bold px-3 py-2 rounded-xl border ${
                                              reward.isActive
                                                ? "text-amber-800 bg-amber-50 border-amber-100 hover:bg-amber-100"
                                                : "text-emerald-800 bg-emerald-50 border-emerald-100 hover:bg-emerald-100"
                                            } disabled:opacity-50`}
                                          >
                                            {rewardTogglingId === reward.id
                                              ? "…"
                                              : reward.isActive
                                                ? "Deactivate"
                                                : "Activate"}
                                          </button>
                                        </div>
                                    </div>
                                ))}
                           </div>
                           {(rewardsState.length ? rewardsState : dashboardData?.rewards ?? []).length === 0 && (
                             <p className="text-center text-gray-500 font-medium py-8">No rewards yet. Create one or use the dashed card above.</p>
                           )}
                       </div>
                   )}

{activeTab==="messaging"&&<Retention pin={sessionPin} mode="messages" cafe={restaurantId}/>}
                   {activeTab === "competitors" && (
                       <div className="animate-in fade-in duration-300 flex flex-col items-center justify-center py-20 text-center">
                           <div className="w-20 h-20 bg-primary-50 border border-primary-100 rounded-3xl shadow-sm flex items-center justify-center text-primary-400 mb-6">
                               <BarChart2 className="w-10 h-10" />
                           </div>
                           <h3 className="text-2xl font-black text-gray-900 mb-2 tracking-tight">Platform Benchmarks <PageHelp section="benchmarks"/></h3>
                           <p className="text-gray-500 max-w-md mx-auto font-medium leading-relaxed mb-6">Compare your metrics anonymously against similar restaurants in your category and city. <br/><br/><span className="bg-gray-100 px-3 py-1 rounded-full text-xs font-bold text-gray-500">Coming soon in Phase 2</span>.</p>
                       </div>
                   )}

               </div>
           </div>
       </main>

       <RewardFormModal
         open={rewardModalOpen}
         mode={rewardModalMode}
         initial={
           rewardModalMode === "edit" && editingReward
             ? {
                 name: editingReward.name,
                 pointsCost: editingReward.pointsCost,
                 description: editingReward.description ?? "",
                 isActive: editingReward.isActive !== false,
               }
             : null
         }
         saving={rewardSaving}
         error={rewardModalError}
         onClose={() => {
           if (!rewardSaving) setRewardModalOpen(false)
         }}
         onSubmit={handleRewardModalSubmit}
       />
    </div>
  )
}
