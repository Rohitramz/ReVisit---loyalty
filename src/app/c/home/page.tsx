"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { LogOut, Store, Sparkles, Clock, Ticket, Star, MapPin } from "lucide-react"
import { ReVisitLogo } from "@/components/ReVisitLogo"

export default function GlobalHomePage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [memberships, setMemberships] = useState<any[]>([])
  const [allRestaurants, setAllRestaurants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [joiningId, setJoiningId] = useState<string | null>(null)

  useEffect(() => {
    const localUserId = localStorage.getItem("loyalty_user_id")
    if (!localUserId) {
      router.push("/c/login")
      return
    }
    setUserId(localUserId)

    fetch(`/api/customer/home?userId=${localUserId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setMemberships(data.memberships)
          setAllRestaurants(data.allRestaurants)
        }
        setLoading(false)
      })
  }, [router])

  const logout = () => {
    localStorage.removeItem("loyalty_user_id")
    router.push("/c/login")
  }

  const handleJoin = async (restaurantId: string) => {
      setJoiningId(restaurantId)
      try {
        const res = await fetch("/api/customer/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, restaurantId })
        })
        if (res.ok) {
            const data = await res.json()
            if (data.success) {
              router.push(`/c/${restaurantId}`)
            } else if (data.error === "User not found") {
              // DB was reset, clear stale session
              localStorage.removeItem("loyalty_user_id")
              router.push("/c/login")
            }
        } else {
          // Could be stale userId after DB reset — clear and re-login  
          localStorage.removeItem("loyalty_user_id")
          router.push("/c/login")
        }
      } catch (error) {
          console.error(error)
          setJoiningId(null)
      }
  }

  if (loading) return <div className="min-h-screen texture-bg flex items-center justify-center"><div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin"></div></div>

  const joinedRestIds = memberships.map(m => m.restaurantId)
  const discoverList = allRestaurants.filter(r => !joinedRestIds.includes(r.id))

  const mockImages = [
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80",
      "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=80",
      "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&q=80",
  ]

  return (
    <div className="min-h-screen texture-bg flex flex-col pt-12 pb-24 relative overflow-x-hidden font-sans">
      <div className="absolute top-[-100px] left-[50%] -translate-x-1/2 w-96 h-96 bg-primary-400 rounded-full blur-[100px] opacity-20 pointer-events-none"></div>

      <div className="flex justify-between items-center mb-8 px-6 relative z-10 animate-enter">
        <ReVisitLogo size="md" />
        <div className="flex items-center gap-3">
          <p className="text-xs font-bold text-gray-500 bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white shadow-sm">My Memberships</p>
          <button onClick={logout} className="w-10 h-10 rounded-xl bg-white/60 backdrop-blur-md flex items-center justify-center text-gray-500 hover:text-gray-900 transition-all border border-white shadow-sm hover:shadow-md">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mb-10 animate-enter" style={{animationDelay: "0.1s"}}>
          <div className="flex overflow-x-auto pb-6 pt-2 px-6 space-x-4 snap-x hide-scrollbar">
              {memberships.length === 0 ? (
                 <div className="min-w-[280px] h-[160px] glass-card flex flex-col items-center justify-center text-center p-6 border-dashed border-2 border-primary-200 snap-center bg-white/40">
                    <Store className="w-8 h-8 text-primary-300 mb-2" />
                    <p className="text-sm font-bold text-gray-500">No active wallets</p>
                    <p className="text-xs text-gray-400 mt-1">Scroll down to discover and join</p>
                 </div>
              ) : (
                  memberships.map((m: any) => (
                    <Link href={`/c/${m.restaurantId}`} key={m.id}>
                        <div 
                        className="min-w-[280px] h-[160px] rounded-[2rem] overflow-hidden relative shadow-md snap-center cursor-pointer active:scale-95 transition-transform group border border-white/50"
                        >
                        <img src={m.restaurant.coverImageUrl || mockImages[0]} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt="Cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 via-gray-900/40 to-transparent"></div>
                        
                        <div className="absolute top-4 right-4 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full border border-white/30 flex items-center shadow-sm">
                            <Ticket className="w-3 h-3 text-white mr-1.5 drop-shadow-sm" />
                            <span className="font-bold text-white text-xs drop-shadow-sm">{m.pointsBalance} pts</span>
                        </div>

                        <div className="absolute bottom-4 left-4 right-4">
                            <p className="text-primary-200 text-xs font-bold uppercase tracking-wider mb-0.5">{m.restaurant.category || "Restaurant"}</p>
                            <h3 className="font-extrabold text-white text-xl tracking-tight leading-tight drop-shadow-md">{m.restaurant.name}</h3>
                        </div>
                        </div>
                    </Link>
                  ))
              )}
          </div>
      </div>

      <div className="px-5 animate-enter" style={{animationDelay: "0.2s"}}>
          <h2 className="text-2xl font-extrabold text-gray-900 mb-5 tracking-tight flex items-center px-1">
             Curated for you 
          </h2>
          <div className="space-y-5">
             {discoverList.map((r, i) => (
                <div key={r.id} className="glass-card overflow-hidden p-3 rounded-[2rem] border-white/70 shadow-md bg-white/60">
                   
                   <div className="flex overflow-x-auto space-x-2 pb-2 hide-scrollbar snap-x h-36">
                        <img src={r.coverImageUrl || mockImages[0]} className="w-56 h-full object-cover rounded-[1.5rem] shrink-0 snap-center shadow-sm border border-white" alt="Cover" />
                        <img src={mockImages[i % mockImages.length]} className="w-56 h-full object-cover rounded-[1.5rem] shrink-0 snap-center shadow-sm border border-white" alt="Food pic" />
                        <img src={mockImages[(i+1) % mockImages.length]} className="w-56 h-full object-cover rounded-[1.5rem] shrink-0 snap-center shadow-sm border border-white" alt="Ambiance pic" />
                   </div>

                   <div className="px-2 pt-2 pb-1">
                       <div className="flex justify-between items-start mb-2">
                          <div>
                              <h3 className="text-xl font-bold text-gray-900 tracking-tight leading-tight">{r.name}</h3>
                              <p className="text-gray-500 text-xs font-medium mt-1 flex items-center">
                                  {r.category || "Cuisine"} • <MapPin className="w-3 h-3 mx-1" /> {(i*1.2 + 1.5).toFixed(1)} km
                              </p>
                          </div>
                          <div className="bg-emerald-600 text-white flex items-center px-2 py-1 rounded-xl shadow-sm border border-emerald-500/50">
                             <span className="font-bold text-sm">4.{8-i}</span>
                             <Star className="w-3 h-3 ml-1 fill-current" />
                          </div>
                       </div>
                   </div>

                   <div className="mt-3 p-4 bg-white/80 border border-white rounded-[1.5rem] shadow-sm">
                       <p className="text-[11px] font-extrabold text-gray-800 mb-3 bg-gray-100/80 inline-block px-3 py-1.5 rounded-lg border border-gray-200/50 tracking-wide">
                            <span className="text-primary-600">Earn {r.pointsPerCurrencyUnit} Points</span> for every ₹{r.currencyUnit} spent
                       </p>
                       
                       <div className="flex justify-between items-end">
                           <div className="flex flex-col">
                               <p className="text-[10px] text-gray-500 font-extrabold uppercase tracking-widest mb-0.5">Welcome Bonus</p>
                               <div className="flex items-center gap-2">
                                  <p className="font-black text-gray-900 text-xl leading-none">{r.welcomeBonus} <span className="text-sm font-bold text-gray-500">Points</span></p>
                               </div>
                               {r.bonusExpiryDays ? (
                                   <div className="flex items-center text-amber-600 font-bold text-[10px] mt-1.5">
                                       <Clock className="w-3 h-3 mr-1" /> Expires in {r.bonusExpiryDays} days
                                   </div>
                               ) : (
                                   <div className="flex items-center text-emerald-600 font-bold text-[10px] mt-1.5">
                                       <Sparkles className="w-3 h-3 mr-1" /> Never expires
                                   </div>
                               )}
                           </div>
                           
                           <button 
                               onClick={() => handleJoin(r.id)}
                               disabled={joiningId === r.id}
                               className="btn-primary py-3 px-6 shadow-primary-600/20 text-sm tracking-wide rounded-xl w-max whitespace-nowrap"
                           >
                               {joiningId === r.id ? "Joining..." : "Join & Claim"}
                           </button>
                       </div>
                   </div>
                </div>
             ))}
             {discoverList.length === 0 && (
                 <p className="text-center text-gray-500 font-medium py-10 bg-white/40 rounded-[2rem] m-2 border border-white/50">You have unlocked all programs!</p>
             )}
          </div>
      </div>

      <style jsx>{`
         .hide-scrollbar::-webkit-scrollbar { display: none; }
         .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  )
}
