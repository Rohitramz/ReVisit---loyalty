"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { BellRing, ChevronLeft, Dot, Sparkles, CheckCircle2 } from "lucide-react"
import { ReVisitLogo } from "@/components/ReVisitLogo"

type InboxMessage = {
  id: string
  membershipId: string
  restaurantId: string
  kind: "SYSTEM" | "OFFER" | "CAMPAIGN" | string
  status: "UNREAD" | "READ" | "ARCHIVED" | string
  title: string
  body: string | null
  ctaLabel: string | null
  ctaHref: string | null
  createdAt: string
  readAt: string | null
  clickedAt: string | null
  membership: {
    id: string
    restaurantId: string
    restaurant: {
      id: string
      name: string
      coverImageUrl: string | null
      category: string | null
    }
  } | null
}

export default function InboxPage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [messages, setMessages] = useState<InboxMessage[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [activeFilter, setActiveFilter] = useState<"all" | "unread" | "offers">("all")

  useEffect(() => {
    const localUserId = localStorage.getItem("loyalty_user_id")
    if (!localUserId) {
      router.push("/c/login")
      return
    }
    setUserId(localUserId)
  }, [router])

  const fetchInbox = async (uid: string, opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true)
    try {
      const res = await fetch(`/api/customer/inbox?userId=${uid}`)
      const data = await res.json()
      if (res.ok && data.success) {
        setMessages(data.messages ?? [])
        setUnreadCount(data.unreadCount ?? 0)
      }
    } finally {
      if (!opts?.silent) setLoading(false)
      setHasLoadedOnce(true)
    }
  }

  useEffect(() => {
    if (!userId) return
    fetchInbox(userId)
    const interval = setInterval(() => fetchInbox(userId, { silent: true }), 5000)
    return () => clearInterval(interval)
  }, [userId])

  const visibleMessages = useMemo(() => {
    if (activeFilter === "unread") return messages.filter((m) => m.status === "UNREAD")
    if (activeFilter === "offers") return messages.filter((m) => m.kind === "OFFER" || m.kind === "CAMPAIGN")
    return messages
  }, [activeFilter, messages])

  const markRead = async (messageId: string) => {
    if (!userId) return
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId && m.status === "UNREAD" ? { ...m, status: "READ", readAt: new Date().toISOString() } : m))
    )
    setUnreadCount((c) => Math.max(0, c - 1))
    await fetch("/api/customer/inbox/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, messageId }),
    })
  }

  const trackClick = async (messageId: string) => {
    if (!userId) return
    await fetch("/api/customer/inbox/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, messageId }),
    })
  }

  if (loading && !hasLoadedOnce) {
    return (
      <div className="min-h-screen texture-bg flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen texture-bg text-gray-900 pb-20 font-sans relative overflow-x-hidden">
      <div className="bg-white/60 backdrop-blur-xl border-b border-white shadow-sm sticky top-0 z-40">
        <div className="px-5 pt-10 pb-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => router.push("/c/home")}
              className="flex items-center text-primary-600 hover:text-primary-800 text-sm font-black tracking-wide transition-colors bg-primary-50/50 w-max px-3 py-1.5 rounded-full border border-primary-100 hover:shadow-sm"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Home
            </button>
            <ReVisitLogo size="sm" />
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/70 border border-white shadow-sm backdrop-blur-md flex items-center justify-center">
                <BellRing className="w-6 h-6 text-primary-600" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight leading-none">Inbox</h1>
                <p className="text-xs text-gray-500 font-bold mt-1">
                  {unreadCount > 0 ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "All caught up"}
                </p>
              </div>
            </div>
            {unreadCount > 0 && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1.5 rounded-full text-xs font-black shadow-sm">
                New
              </div>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            {[
              { id: "all", label: "All" },
              { id: "unread", label: "Unread" },
              { id: "offers", label: "Offers" },
            ].map((f) => {
              const isActive = activeFilter === (f.id as any)
              return (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id as any)}
                  className={`px-4 py-2 rounded-full text-xs font-black transition-all border ${
                    isActive ? "bg-gray-900 text-white border-gray-900 shadow-sm" : "bg-white/70 text-gray-700 border-white hover:bg-white"
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="px-6 pt-6">
        {visibleMessages.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-primary-50 border border-primary-100 flex items-center justify-center mx-auto mb-4 shadow-sm">
              <Sparkles className="w-7 h-7 text-primary-500" />
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-1">No messages yet</h2>
            <p className="text-sm text-gray-500 font-medium">
              Your updates, offers, and visit bonuses will appear here after you join a restaurant or redeem rewards.
            </p>
            <button onClick={() => router.push("/c/home")} className="btn-primary mt-6 w-full max-w-sm mx-auto">
              Explore restaurants
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleMessages.map((m) => {
              const restaurantName = m.membership?.restaurant?.name ?? "Restaurant"
              const isUnread = m.status === "UNREAD"
              const badge =
                m.kind === "OFFER" || m.kind === "CAMPAIGN"
                  ? { label: "Offer", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                  : { label: "Update", cls: "bg-primary-50 text-primary-800 border-primary-100" }

              return (
                <div
                  key={m.id}
                  className={`glass-card p-5 border transition-all ${isUnread ? "border-primary-200/70 shadow-md" : "border-white/60"}`}
                  onClick={() => {
                    if (isUnread) markRead(m.id)
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${badge.cls}`}>{badge.label}</span>
                        <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">{restaurantName}</span>
                        {isUnread && (
                          <span className="inline-flex items-center text-[10px] font-black text-primary-700 bg-primary-100/60 px-2 py-1 rounded-full border border-primary-200">
                            <Dot className="w-4 h-4 -ml-1" />
                            Unread
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-gray-900 tracking-tight leading-snug">{m.title}</h3>
                      {m.body && <p className="text-sm text-gray-600 font-medium mt-1 leading-snug">{m.body}</p>}

                      {m.ctaHref && (
                        <div className="mt-4">
                          <Link
                            href={m.ctaHref}
                            onClick={() => trackClick(m.id)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 text-white text-xs font-black shadow-md shadow-gray-900/20 active:scale-95 transition-transform"
                          >
                            {m.ctaLabel ?? "Open"}
                            <CheckCircle2 className="w-4 h-4" />
                          </Link>
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10px] font-bold text-gray-400">
                        {new Date(m.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </p>
                      <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                        {new Date(m.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

