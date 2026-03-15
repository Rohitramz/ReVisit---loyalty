"use client"

import { use, useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ReVisitLogo } from "@/components/ReVisitLogo"
import { Lock, LayoutDashboard, MessageSquare, Users, Settings, LogOut, ArrowUpRight, ArrowDownRight, Award, ChevronDown, Download, BarChart2, Star, TrendingUp, Users as UsersIcon, CreditCard, Activity } from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'

export default function DashboardPage({ params }: { params: Promise<{ "restaurant-id": string }> }) {
  const router = useRouter()
  const unwrappedParams = use(params)
  const restaurantId = unwrappedParams["restaurant-id"]

  const [pin, setPin] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [error, setError] = useState("")

  const [activeTab, setActiveTab] = useState<"overview" | "feedback" | "customers" | "rewards" | "messaging" | "competitors">("overview")
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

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
          } else {
              setError(data.error || "Dashboard access failed")
              sessionStorage.removeItem(`revisit_dash_${restaurantId}`)
          }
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
  }

  if (loading) return <div className="min-h-screen bg-[#faf8fc] flex items-center justify-center"><div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin"></div></div>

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
       <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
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

       {/* Main Context Area */}
       <main className="flex-1 flex flex-col h-screen overflow-h-hidden">
           {/* Top Header */}
           <header className="h-20 bg-white border-b border-gray-200 flex items-center justify-between px-8 shrink-0">
               <div>
                   <h2 className="text-2xl font-black tracking-tight">Manager Dashboard</h2>
                   <p className="text-sm text-gray-500 font-medium">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
               </div>
               <div className="flex items-center gap-4">
                   <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors">
                       <LogOut className="w-4 h-4" /> Lock & Log Out
                   </button>
                   <button className="w-10 h-10 rounded-full border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors shadow-sm">
                       <Settings className="w-5 h-5" />
                   </button>
               </div>
           </header>
           
           {/* Content Scroll Area */}
           <div className="flex-1 overflow-y-auto p-8">
               <div className="max-w-6xl mx-auto">
                   
                   {activeTab === "overview" && dashboardData?.summary && (
                       <div className="animate-in fade-in duration-300 space-y-6">
                           
                           {/* TOP ROW: KPIs */}
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                               
                               <div className="bg-gradient-to-br from-primary-500 to-primary-700 p-6 rounded-3xl shadow-lg shadow-primary-500/20 text-white relative overflow-hidden">
                                   <div className="absolute top-[-20%] right-[-10%] w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                                   <div className="flex justify-between items-start mb-4">
                                       <div>
                                           <p className="text-primary-100 font-medium text-sm">Total Revenue (Proxy)</p>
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
                                           <p className="text-gray-400 font-medium text-sm">Total Members</p>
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
                                  <div>
                                      <p className="text-gray-500 font-medium text-sm flex justify-between items-center">
                                          Retention Health
                                          <Activity className="w-4 h-4 text-primary-500" />
                                      </p>
                                      <div className="mt-4 space-y-3">
                                          <div className="flex items-center justify-between">
                                              <span className="flex items-center gap-2 text-sm font-bold text-gray-700"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Healthy</span>
                                              <span className="font-black">{dashboardData.retention?.healthy}</span>
                                          </div>
                                          <div className="flex items-center justify-between">
                                              <span className="flex items-center gap-2 text-sm font-bold text-gray-700"><span className="w-2 h-2 rounded-full bg-amber-500"></span> At Risk</span>
                                              <span className="font-black">{dashboardData.retention?.atRisk}</span>
                                          </div>
                                          <div className="flex items-center justify-between">
                                              <span className="flex items-center gap-2 text-sm font-bold text-gray-700"><span className="w-2 h-2 rounded-full bg-red-500"></span> Churned</span>
                                              <span className="font-black">{dashboardData.retention?.churned}</span>
                                          </div>
                                      </div>
                                  </div>
                               </div>

                           </div>

                           {/* MIDDLE ROW: Small Metrics */}
                           <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500"><Star className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Avg Rating</p>
                                       <h4 className="text-xl font-black text-gray-900">{dashboardData.feedbackSummary?.avgOverall.toFixed(1)} <span className="text-sm font-medium text-gray-400">/ 5.0</span></h4>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500"><TrendingUp className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Avg Bill Size</p>
                                       <h4 className="text-xl font-black text-gray-900">₹{dashboardData.summary?.avgBillSize.toFixed(0)}</h4>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500"><Activity className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Visits / Member</p>
                                       <h4 className="text-xl font-black text-gray-900">{dashboardData.summary?.avgVisitsPerMember.toFixed(1)} <span className="text-sm font-medium text-gray-400">avg</span></h4>
                                   </div>
                               </div>
                               <div className="bg-white p-5 rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.03)] border border-gray-50 flex items-center gap-4">
                                   <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500"><Award className="w-6 h-6" /></div>
                                   <div>
                                       <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-0.5">Redemptions</p>
                                       <h4 className="text-xl font-black text-gray-900">{dashboardData.summary?.totalRedemptions} <span className="text-sm font-medium text-gray-400">total</span></h4>
                                   </div>
                               </div>
                           </div>

                           {/* BOTTOM ROW: Charts */}
                           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                               
                               {/* Customer Analytics (Inspiration: Large Area Chart) */}
                               <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100">
                                   <h3 className="text-lg font-bold mb-6 text-gray-900">Visit Analytics (Last 30 Days)</h3>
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
                                   <h3 className="text-lg font-bold mb-2 text-gray-900">Tier Distribution</h3>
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

                   {activeTab === "feedback" && dashboardData?.feedbackSummary && (
                       <div className="animate-in fade-in duration-300 space-y-6">
                           
                           {/* Category Scores */}
                           <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                                    <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Food</p>
                                    <h4 className="text-3xl font-black text-gray-900">{dashboardData.feedbackSummary.avgFood.toFixed(1)}</h4>
                                </div>
                                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                                    <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Service</p>
                                    <h4 className="text-3xl font-black text-gray-900">{dashboardData.feedbackSummary.avgService.toFixed(1)}</h4>
                                </div>
                                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                                    <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Ambience</p>
                                    <h4 className="text-3xl font-black text-gray-900">{dashboardData.feedbackSummary.avgAmbience.toFixed(1)}</h4>
                                </div>
                                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                                    <p className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Value</p>
                                    <h4 className="text-3xl font-black text-gray-900">{dashboardData.feedbackSummary.avgValue.toFixed(1)}</h4>
                                </div>
                           </div>
                           
                           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                               {/* Top Dishes */}
                               <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100">
                                   <div className="flex items-center gap-3 mb-6">
                                       <div className="p-2 bg-amber-50 rounded-xl"><Star className="w-5 h-5 text-amber-500" /></div>
                                       <h3 className="text-lg font-bold text-gray-900">Highest Rated Dishes</h3>
                                   </div>
                                   <div className="space-y-4">
                                       {dashboardData.feedbackSummary.topDishes.length === 0 ? <p className="text-gray-500 italic">No dish data yet.</p> : dashboardData.feedbackSummary.topDishes.map((dish: any, idx: number) => (
                                           <div key={idx} className="flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 transition-colors">
                                               <div className="flex items-center gap-3">
                                                   <span className="text-gray-400 font-bold w-4">{idx + 1}</span>
                                                   <div>
                                                       <p className="font-bold text-gray-900 mb-0.5">{dish.name}</p>
                                                       <p className="text-xs text-gray-500">{dish.mentions} mentions</p>
                                                   </div>
                                               </div>
                                               <div className="text-right">
                                                    <span className="flex items-center gap-1 font-black text-gray-900"><Star className="w-4 h-4 text-emerald-500 fill-emerald-500" /> {dish.avgRatingWhenMentioned.toFixed(1)}</span>
                                                    <span className="text-xs text-gray-500 block">Avg Bill: ₹{dish.avgBillWhenOrdered.toFixed(0)}</span>
                                               </div>
                                           </div>
                                       ))}
                                   </div>
                                </div>

                               {/* Underperforming Dishes */}
                               <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100">
                                   <div className="flex items-center gap-3 mb-6">
                                       <div className="p-2 bg-red-50 rounded-xl"><TrendingUp className="w-5 h-5 text-red-500 rotate-180" /></div>
                                       <h3 className="text-lg font-bold text-gray-900">Menu Optimization Warning</h3>
                                   </div>
                                   <p className="text-sm text-gray-500 mb-4">Dishes with frequently below-average ratings.</p>
                                   <div className="space-y-4">
                                       {dashboardData.feedbackSummary.underperformers.length === 0 ? <p className="text-emerald-500 font-medium">All monitored dishes are performing well!</p> : dashboardData.feedbackSummary.underperformers.map((dish: any, idx: number) => (
                                           <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-red-50/50">
                                               <div>
                                                   <p className="font-bold text-gray-900 mb-0.5">{dish.name}</p>
                                                   <p className="text-xs text-gray-500">{dish.mentions} mentions</p>
                                               </div>
                                               <span className="flex items-center gap-1 font-black text-red-600"><Star className="w-4 h-4 text-red-500 fill-red-500" /> {dish.avgRatingWhenMentioned.toFixed(1)}</span>
                                           </div>
                                       ))}
                                   </div>
                               </div>
                           </div>

                       </div>
                   )}

                   {activeTab === "customers" && (
                       <div className="animate-in fade-in duration-300">
                           <div className="flex items-center justify-between mb-6">
                               <h3 className="text-xl font-bold text-gray-900">Customer Segmentation</h3>
                               <a 
                                  href={`/api/dashboard/${restaurantId}/export`} 
                                  target="_blank"
                                  className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 shadow-sm transition-all"
                               >
                                  <Download className="w-4 h-4" /> Export CSV
                               </a>
                           </div>
                           <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100 overflow-hidden">
                               <table className="w-full text-left">
                                   <thead className="bg-gray-50 text-gray-500 text-xs uppercase font-bold tracking-wider">
                                       <tr>
                                           <th className="px-6 py-4">Customer</th>
                                           <th className="px-6 py-4">Tier Group</th>
                                           <th className="px-6 py-4">Points</th>
                                           <th className="px-6 py-4 text-right">Status</th>
                                       </tr>
                                   </thead>
                                   <tbody className="divide-y divide-gray-100">
                                        {dashboardData.customers?.map((customer: any) => (
                                           <tr key={customer.id} className="hover:bg-gray-50/50 transition-colors">
                                               <td className="px-6 py-4">
                                                   <p className="font-bold text-gray-900">{customer.name}</p>
                                                   <p className="text-xs text-gray-500">{customer.phone}</p>
                                               </td>
                                               <td className="px-6 py-4">
                                                   <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border border-gray-200 bg-white shadow-sm text-gray-700">
                                                       {customer.tier}
                                                   </span>
                                               </td>
                                               <td className="px-6 py-4">
                                                   <p className="font-black text-primary-600">{customer.points.toLocaleString()} <span className="text-xs font-bold text-gray-400">PTS</span></p>
                                                   <p className="text-xs text-gray-500">Lifetime: {customer.lifetimePoints.toLocaleString()}</p>
                                               </td>
                                               <td className="px-6 py-4 text-right">
                                                   {customer.status === 'Healthy' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Healthy</span>}
                                                   {customer.status === 'At Risk' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-700"><span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> At Risk</span>}
                                                   {customer.status === 'Churned' && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-red-50 text-red-700"><span className="w-1.5 h-1.5 rounded-full bg-red-500"></span> Churned</span>}
                                               </td>
                                           </tr>
                                        ))}
                                        {dashboardData.customers?.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="px-6 py-8 text-center text-gray-500 font-medium bg-white">
                                                   No customers found yet.
                                                </td>
                                            </tr>
                                        )}
                                   </tbody>
                               </table>
                           </div>
                       </div>
                   )}

                   {activeTab === "rewards" && (
                       <div className="animate-in fade-in duration-300">
                           <div className="flex items-center justify-between mb-6">
                               <h3 className="text-xl font-bold text-gray-900">Rewards Manager</h3>
                               <button className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-xl text-sm font-bold hover:bg-primary-600 shadow-md transition-all">
                                  <Award className="w-4 h-4" /> Create Reward
                               </button>
                           </div>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-6 flex flex-col items-center justify-center text-gray-400 hover:text-primary-500 hover:border-primary-200 hover:bg-primary-50/50 transition-all cursor-pointer min-h-[200px]">
                                    <Award className="w-8 h-8 mb-2" />
                                    <p className="font-bold">Add New Reward</p>
                                </div>
                                {/* Map over rewards */}
                                {dashboardData.rewards?.map((reward: any) => (
                                    <div key={reward.id} className={`bg-white rounded-3xl shadow-sm border ${reward.isActive ? 'border-gray-100' : 'border-gray-100 opacity-60'} p-6 flex flex-col`}>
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
                                        <h4 className="font-bold text-gray-900 mb-1">{reward.name}</h4>
                                        <p className="text-xs text-gray-500 flex-1 mb-6 line-clamp-2">{reward.description || `Redeem for ${reward.pointsCost} pts`}</p>
                                        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                                            <span className="font-black text-primary-600">{reward.pointsCost} <span className="text-xs font-bold text-gray-400">PTS</span></span>
                                            <button className="text-sm font-bold text-gray-400 hover:text-gray-900">Edit</button>
                                        </div>
                                    </div>
                                ))}
                           </div>
                       </div>
                   )}

                   {activeTab === "messaging" && (
                       <div className="animate-in fade-in duration-300 flex flex-col items-center justify-center py-20 text-center">
                           <div className="w-20 h-20 bg-primary-50 border border-primary-100 rounded-3xl shadow-sm flex items-center justify-center text-primary-400 mb-6">
                               <MessageSquare className="w-10 h-10" />
                           </div>
                           <h3 className="text-2xl font-black text-gray-900 mb-2 tracking-tight">Automated Messaging</h3>
                           <p className="text-gray-500 max-w-md mx-auto font-medium leading-relaxed mb-6">Trigger SMS and Push notifications to customers who are "At Risk" of churning or send mass campaigns. <br/><br/><span className="bg-gray-100 px-3 py-1 rounded-full text-xs font-bold text-gray-500">Coming soon in Phase 2</span>.</p>
                       </div>
                   )}

                   {activeTab === "competitors" && (
                       <div className="animate-in fade-in duration-300 flex flex-col items-center justify-center py-20 text-center">
                           <div className="w-20 h-20 bg-primary-50 border border-primary-100 rounded-3xl shadow-sm flex items-center justify-center text-primary-400 mb-6">
                               <BarChart2 className="w-10 h-10" />
                           </div>
                           <h3 className="text-2xl font-black text-gray-900 mb-2 tracking-tight">Platform Benchmarks</h3>
                           <p className="text-gray-500 max-w-md mx-auto font-medium leading-relaxed mb-6">Compare your metrics anonymously against similar restaurants in your category and city. <br/><br/><span className="bg-gray-100 px-3 py-1 rounded-full text-xs font-bold text-gray-500">Coming soon in Phase 2</span>.</p>
                       </div>
                   )}

               </div>
           </div>
       </main>
    </div>
  )
}
