import React from "react"

interface ReVisitLogoProps {
  size?: "sm" | "md" | "lg" | "xl"
  className?: string
  showTagline?: boolean
}

export function ReVisitLogo({ size = "md", className = "", showTagline = false }: ReVisitLogoProps) {
  const sizeMap = {
    sm: { text: "text-xl", tag: "text-[9px]", icon: "w-7 h-7 text-xs" },
    md: { text: "text-3xl", tag: "text-[10px]", icon: "w-10 h-10 text-sm" },
    lg: { text: "text-5xl", tag: "text-xs", icon: "w-14 h-14 text-base" },
    xl: { text: "text-6xl", tag: "text-sm", icon: "w-16 h-16 text-lg" },
  }

  const s = sizeMap[size]

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <h1
        className={`${s.text} font-black tracking-tight leading-none select-none`}
        style={{ letterSpacing: "-0.02em" }}
      >
        <span
          className="text-transparent"
          style={{
            background: "linear-gradient(135deg, #7c3aed 0%, #a855f7 60%, #c084fc 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          Re
        </span>
        <span className="text-gray-900">Vi</span>
        <span
          className="text-transparent"
          style={{
            background: "linear-gradient(135deg, #7c3aed 0%, #a855f7 60%, #c084fc 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          sit
        </span>
      </h1>
      {showTagline && (
        <p className={`${s.tag} font-bold text-gray-400 uppercase tracking-[0.2em] mt-0.5`}>
          Your Loyalty Wallet
        </p>
      )}
    </div>
  )
}

export function ReVisitIconBadge({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizeMap = {
    sm: "w-9 h-9 text-sm rounded-xl",
    md: "w-14 h-14 text-lg rounded-2xl",
    lg: "w-20 h-20 text-2xl rounded-[1.5rem]",
  }

  return (
    <div
      className={`${sizeMap[size]} flex items-center justify-center font-black shadow-lg border border-white/50 select-none`}
      style={{
        background: "linear-gradient(135deg, #7c3aed 0%, #9333ea 50%, #a855f7 100%)",
        boxShadow: "0 8px 32px rgba(124, 58, 237, 0.4), inset 0 1px 0 rgba(255,255,255,0.15)",
      }}
    >
      <span className="text-white drop-shadow-sm">R<span style={{ opacity: 0.85 }}>V</span></span>
    </div>
  )
}
