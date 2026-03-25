"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { LogOut, Store, Sparkles, Clock, Ticket, Star, MapPin, BellRing } from "lucide-react"
import { ReVisitLogo } from "@/components/ReVisitLogo"

export default function GlobalHomePage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [memberships, setMemberships] = useState<any[]>([])
  const [allRestaurants, setAllRestaurants] = useState<any[]>([])
  const [userName, setUserName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [joiningId, setJoiningId] = useState<string | null>(null)
  const [showProfile, setShowProfile] = useState(false)
  const [unreadInboxCount, setUnreadInboxCount] = useState(0)
  
  // Dummy profile states for UI only
  const [profileName, setProfileName] = useState("")
  const [profileCity, setProfileCity] = useState("Mumbai")
  const [profileCuisine, setProfileCuisine] = useState("Italian")

  useEffect(() => {
    if (userName && !profileName) {
      setProfileName(userName)
    }
  }, [userName, profileName])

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
          setUserName(data.userName)
        }
        setLoading(false)
      })
  }, [router])

  useEffect(() => {
    if (!userId) return
    const fetchUnread = async () => {
      try {
        const res = await fetch(`/api/customer/inbox?userId=${userId}`)
        const data = await res.json()
        if (res.ok && data.success) setUnreadInboxCount(data.unreadCount ?? 0)
      } catch {}
    }
    fetchUnread()
    const interval = setInterval(fetchUnread, 5000)
    return () => clearInterval(interval)
  }, [userId])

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
    <div className="min-h-screen texture-bg flex flex-col relative overflow-x-hidden font-sans">
      
      {/* 2a. Header — Greeting Section */}
      <div className="pt-12 px-6 pb-6 relative z-10 animate-enter">
        <div className="flex justify-between items-center mb-6">
          <ReVisitLogo size="sm" />
          <div className="flex items-center gap-3">
            <Link
              href="/c/inbox"
              className="relative w-10 h-10 rounded-full bg-white/60 backdrop-blur-md flex items-center justify-center text-gray-600 hover:text-gray-900 transition-all border border-white shadow-sm"
            >
              {unreadInboxCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
              )}
              <BellRing className="w-5 h-5 text-gray-700" />
            </Link>

            {/* Profile Avatar Trigger */}
            <button 
                onClick={() => setShowProfile(true)}
                className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold shadow-md shadow-primary-500/30 hover:scale-105 transition-transform border-2 border-white"
            >
               {userName ? userName.charAt(0).toUpperCase() : "U"}
            </button>
          </div>
        </div>
        <div className="mt-2">
          <h1 className="text-3xl font-black text-gray-900 tracking-tight leading-tight">
            Hi, {userName ? userName.split(' ')[0] : 'there'} 👋
          </h1>
          <p className="text-gray-500 font-medium mt-1">Your loyalty rewards, all in one place</p>
        </div>
      </div>

      {/* Profile Modal */}
      {showProfile && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end p-0 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-t-[2rem] p-6 pt-8 w-full shadow-2xl relative animate-in slide-in-from-bottom-10 duration-300">
             <button onClick={() => setShowProfile(false)} className="absolute top-5 right-5 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors">✕</button>
             
             <div className="flex items-center gap-4 mb-6">
                 <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-primary-400 to-primary-600 flex items-center justify-center text-white font-black text-2xl shadow-md border-4 border-primary-50">
                    {userName ? userName.charAt(0).toUpperCase() : "U"}
                 </div>
                 <div>
                    <h3 className="text-2xl font-black text-gray-900 tracking-tight">Your Profile</h3>
                    <p className="text-gray-500 text-sm font-medium">Manage your personal details</p>
                 </div>
             </div>
             
             <div className="space-y-4 mb-8">
                 <div>
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block ml-1">Full Name</label>
                     <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all" />
                 </div>
                 <div>
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block ml-1">City</label>
                     <input type="text" value={profileCity} onChange={(e) => setProfileCity(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all" />
                 </div>
                 <div>
                     <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block ml-1">Favorite Cuisine</label>
                     <select value={profileCuisine} onChange={(e) => setProfileCuisine(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all appearance-none">
                         <option value="Italian">Italian 🍕</option>
                         <option value="Indian">Indian 🍛</option>
                         <option value="Chinese">Chinese 🍜</option>
                         <option value="Mexican">Mexican 🌮</option>
                         <option value="Japanese">Japanese 🍣</option>
                     </select>
                 </div>
             </div>
             
             <div className="flex gap-3">
                 <button onClick={logout} className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl border border-red-200 text-red-600 font-bold text-sm bg-red-50 hover:bg-red-100 transition-colors active:scale-95">
                     <LogOut className="w-4 h-4" /> Log Out
                 </button>
                 <button 
                     onClick={async () => {
                         try {
                           const res = await fetch("/api/customer/profile", {
                               method: "POST",
                               headers: { "Content-Type": "application/json" },
                               body: JSON.stringify({ userId, name: profileName, city: profileCity, favoriteCuisine: profileCuisine })
                           })
                           if (res.ok) {
                               const data = await res.json()
                               if (data.success) {
                                   setUserName(profileName)
                                   setShowProfile(false)
                               }
                           }
                         } catch (e) {
                           console.error(e)
                         }
                     }} 
                     className="flex-[2] btn-primary py-3.5 rounded-xl shadow-md"
                 >
                     Save Preferences
                 </button>
             </div>
          </div>
        </div>
      )}

      {/* 2b. My Wallets — Horizontal Scroll */}
      <div className="mb-8 animate-enter" style={{animationDelay: "0.1s"}}>
          <div className="px-6 mb-4 flex justify-between items-end">
            <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">My Wallets</h2>
          </div>
          <div className="flex overflow-x-auto pb-6 pt-2 px-6 space-x-4 snap-x hide-scrollbar">
              {memberships.length === 0 ? (
                 <div className="min-w-[260px] h-[180px] glass-card flex flex-col items-center justify-center text-center p-6 border-dashed border-2 border-primary-200 snap-center bg-white/40">
                    <Store className="w-8 h-8 text-primary-300 mb-2" />
                    <p className="text-sm font-bold text-gray-500">No active wallets</p>
                    <p className="text-xs text-gray-400 mt-1">Scroll down to discover and join</p>
                 </div>
              ) : (
                  memberships.map((m: any) => (
                    <Link href={`/c/${m.restaurantId}`} key={m.id}>
                        <div 
                        className="min-w-[260px] h-[180px] rounded-3xl overflow-hidden relative shadow-[0_8px_20px_rgb(0,0,0,0.08)] snap-center cursor-pointer active:scale-95 transition-transform group border border-white/50"
                        >
                        <img src={m.restaurant.coverImageUrl || mockImages[0]} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt="Cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 via-gray-900/30 to-black/10"></div>
                        
                        {/* Tier Badge Top Left */}
                        <div className="absolute top-4 left-4">
                            {m.currentTier ? (
                              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border shadow-sm backdrop-blur-md"
                                    style={{
                                        backgroundColor: `${m.currentTier.color}20`,
                                        borderColor: `${m.currentTier.color}50`,
                                        color: m.currentTier.color === '#64748b' ? '#f8fafc' : '#fff'
                                    }}>
                                {m.currentTier.name} 
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/30 bg-white/20 text-white shadow-sm backdrop-blur-md">
                                Member
                              </span>
                            )}
                        </div>

                        {/* Points Badge Top Right */}
                        <div className="absolute top-4 right-4 bg-white/95 px-2.5 py-1 rounded-full shadow-sm flex items-center">
                            <span className="mr-1 text-xs">🪙</span>
                            <span className="font-extrabold text-gray-900 text-xs tracking-tight">{m.pointsBalance} <span className="text-[10px] font-bold text-gray-500">pts</span></span>
                        </div>

                        {/* Bottom Info */}
                        <div className="absolute bottom-4 left-4 right-4">
                            <p className="text-white/80 text-[10px] font-bold uppercase tracking-widest mb-0.5">{m.restaurant.category || "Restaurant"}</p>
                            <h3 className="font-extrabold text-white text-xl tracking-tight leading-tight drop-shadow-md">{m.restaurant.name}</h3>
                        </div>
                        </div>
                    </Link>
                  ))
              )}
          </div>
      </div>

      {/* 2c. Curated For You — Horizontal Scroll */}
      <div className="mb-12 animate-enter" style={{animationDelay: "0.2s"}}>
          <div className="px-6 mb-4 flex justify-between items-end">
            <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Curated for you</h2>
            <button className="text-sm font-bold text-primary-600 hover:text-primary-700">View All</button>
          </div>
          
          <div className="flex overflow-x-auto pb-8 pt-2 px-6 space-x-5 snap-x hide-scrollbar">
             {discoverList.map((r, i) => (
                <div key={r.id} className="min-w-[300px] w-[300px] bg-white rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 snap-center flex flex-col group">
                   
                   {/* Cover Image Area */}
                   <div className="relative h-44 overflow-hidden">
                        <img src={r.coverImageUrl || mockImages[i % mockImages.length]} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="Cover" />
                        <div className="absolute top-3 right-3 bg-white/95 px-2.5 py-1 rounded-full shadow-sm">
                            <span className="font-bold text-[11px] text-gray-900 tracking-wide flex items-center">
                                <Sparkles className="w-3 h-3 text-amber-500 mr-1" />
                                {r.welcomeBonus} pts
                            </span>
                        </div>
                   </div>

                   {/* Content Area */}
                   <div className="p-4 flex-1 flex flex-col">
                       <div className="flex justify-between items-start mb-1">
                          <h3 className="text-lg font-extrabold text-gray-900 tracking-tight leading-tight truncate pr-2">{r.name}</h3>
                          <div className="flex items-center text-gray-900 font-bold text-sm shrink-0">
                             <Star className="w-3.5 h-3.5 mr-1 fill-gray-900" />
                             4.{8-i}
                          </div>
                       </div>
                       
                       <p className="text-gray-500 text-xs font-medium mb-4 flex items-center">
                          {r.category || "Cuisine"} • <MapPin className="w-3 h-3 mx-1" /> {(i*1.2 + 1.5).toFixed(1)} km
                       </p>

                       <div className="mt-auto flex items-center justify-between pt-4 border-t border-gray-100">
                          <div className="flex flex-col">
                              <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Earn Rate</span>
                              <span className="font-bold text-sm text-gray-900">{r.pointsPerCurrencyUnit} pts / ₹{r.currencyUnit}</span>
                          </div>
                          <button 
                              onClick={() => handleJoin(r.id)}
                              disabled={joiningId === r.id}
                              className="bg-gray-900 hover:bg-gray-800 text-white font-bold py-2 px-4 rounded-xl text-sm transition-colors active:scale-95 flex items-center"
                          >
                              {joiningId === r.id ? "Joining..." : "Join"}
                              {!joiningId && <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>}
                          </button>
                       </div>
                   </div>
                </div>
             ))}
             {discoverList.length === 0 && (
                 <div className="min-w-full text-center py-10">
                     <p className="text-gray-500 font-medium bg-white/40 rounded-[2rem] inline-block px-6 py-4 border border-white/50">You have unlocked all programs!</p>
                 </div>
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
