"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Lock } from "lucide-react"
import { ReVisitLogo, ReVisitIconBadge } from "@/components/ReVisitLogo"

export default function GlobalLoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<"phone" | "otp">("phone")
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (phone.length < 5) return
    setStep("otp")
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    if (otp !== "000000") {
      setLoading(false)
      setError("Invalid OTP. Use 000000 for the demo.")
      return
    }

    try {
      const res = await fetch("/api/customer/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone })
      })

      const data = await res.json()
      if (res.ok && data.user) {
        localStorage.setItem("loyalty_user_id", data.user.id)
        router.push("/c/home")
      } else {
        setError("Error authenticating. Please try again.")
      }
    } catch (err) {
      setError("Network error.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen texture-bg flex flex-col justify-center px-6 relative overflow-hidden font-sans pb-20">
      
       {/* Decorative Background Elements */}
       <div className="absolute top-[-50px] left-[-50px] w-72 h-72 bg-primary-400 rounded-full blur-[80px] opacity-20 pointer-events-none z-0"></div>
       <div className="absolute bottom-[-50px] right-[-50px] w-96 h-96 bg-primary-600 rounded-full blur-[100px] opacity-10 pointer-events-none z-0"></div>

      <div className="max-w-md w-full mx-auto relative z-10">
        
        <div className="text-center mb-10 animate-enter">
           <div className="flex flex-col items-center gap-4 mb-6">
               <ReVisitIconBadge size="lg" />
               <ReVisitLogo size="lg" showTagline={true} />
           </div>
           <p className="text-gray-500 font-medium text-base leading-tight px-4 mt-2">
             {step === "phone" 
               ? "Enter your phone number to access your loyalty wallets." 
               : `Enter the 6-digit code sent to ${phone}.`}
           </p>
        </div>

        <div className="glass-card p-8 sm:p-10 animate-enter" style={{animationDelay: "0.1s"}}>
            {step === "phone" && (
            <form onSubmit={handlePhoneSubmit} className="space-y-6">
                <div>
                <input 
                    type="tel" 
                    placeholder="Phone number" 
                    required 
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white/50 border border-white/60 py-4 px-6 rounded-2xl text-xl font-bold text-gray-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/30 transition-all shadow-inner placeholder-gray-400"
                />
                </div>
                <button 
                type="submit" 
                className="w-full bg-gray-900 hover:bg-black text-white font-bold py-4 rounded-2xl transition-all shadow-xl shadow-gray-900/20 active:scale-95 flex justify-center items-center group text-lg"
                >
                Continue <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </button>
            </form>
            )}

            {step === "otp" && (
            <form onSubmit={handleOtpSubmit} className="space-y-6">
                <div>
                <div className="flex relative items-center">
                    <Lock className="w-6 h-6 text-primary-400 absolute left-5" />
                    <input 
                    type="text" 
                    placeholder="OTP Code" 
                    maxLength={6}
                    required 
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full bg-white/50 border border-white/60 py-4 pl-14 pr-6 rounded-2xl text-2xl font-mono font-black text-gray-900 tracking-[0.4em] focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/30 transition-all shadow-inner placeholder-gray-300"
                    />
                </div>
                <div className="mt-3 flex items-center justify-between px-2">
                    <p className="text-xs font-bold text-primary-600 bg-primary-50 px-3 py-1 rounded-full">Demo PIN: 000000</p>
                    <button 
                        type="button"
                        onClick={() => setStep("phone")}
                        className="text-gray-400 font-bold hover:text-gray-900 transition-colors text-xs"
                    >
                        Change Number
                    </button>
                </div>
                </div>

                {error && <p className="text-red-500 text-sm font-bold bg-red-50 p-3 rounded-xl border border-red-100">{error}</p>}

                <button 
                type="submit" 
                disabled={loading || otp.length < 6}
                className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 text-white font-bold py-4 rounded-2xl transition-all shadow-xl shadow-primary-600/30 active:scale-95 flex justify-center items-center text-lg mt-2"
                >
                {loading ? "Verifying..." : "Sign In & View Wallet"}
                </button>
            </form>
            )}
        </div>
      </div>
    </div>
  )
}
