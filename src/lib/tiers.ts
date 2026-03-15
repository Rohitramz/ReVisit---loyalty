// ─── Tier System Utility ──────────────────────────────────────────────────────
// Shared between API routes and frontend components.

export type TierDef = {
  name: string
  minPoints: number
  multiplier: number
  color: string // Tailwind class for badge background
  textColor: string // Tailwind class for badge text
}

export const DEFAULT_TIERS: TierDef[] = [
  { name: "Silver",   minPoints: 0,    multiplier: 1.0,  color: "bg-slate-200",  textColor: "text-slate-700" },
  { name: "Gold",     minPoints: 1000, multiplier: 1.25, color: "bg-amber-300",  textColor: "text-amber-900" },
  { name: "Platinum", minPoints: 5000, multiplier: 1.5,  color: "bg-violet-300", textColor: "text-violet-900" },
]

// Emoji icon per tier
export const TIER_ICON: Record<string, string> = {
  Silver:   "🥈",
  Gold:     "🥇",
  Platinum: "💎",
}

/**
 * Parse a restaurant's tierConfig JSON string into TierDef[].
 * If the JSON is null / invalid, returns DEFAULT_TIERS.
 */
export function getTierConfig(tierConfigJson: string | null | undefined): TierDef[] {
  if (!tierConfigJson) return DEFAULT_TIERS
  try {
    const parsed: Array<{ name: string; minPoints: number; multiplier: number }> = JSON.parse(tierConfigJson)
    // Merge colour info from defaults (match by name) or use fallback
    return parsed.map((t) => {
      const match = DEFAULT_TIERS.find((d) => d.name.toLowerCase() === t.name.toLowerCase())
      return {
        name: t.name,
        minPoints: t.minPoints,
        multiplier: t.multiplier,
        color: match?.color ?? "bg-gray-200",
        textColor: match?.textColor ?? "text-gray-700",
      }
    })
  } catch {
    return DEFAULT_TIERS
  }
}

/**
 * Returns the TierDef the customer currently sits in,
 * based on their lifetime points earned.
 */
export function getCurrentTier(lifetimePoints: number, tiers: TierDef[]): TierDef {
  const sorted = [...tiers].sort((a, b) => b.minPoints - a.minPoints)
  return sorted.find((t) => lifetimePoints >= t.minPoints) ?? tiers[0]
}

/**
 * Returns the next tier above the customer's current tier, or null if already at max.
 */
export function getNextTier(lifetimePoints: number, tiers: TierDef[]): TierDef | null {
  const sorted = [...tiers].sort((a, b) => a.minPoints - b.minPoints)
  return sorted.find((t) => t.minPoints > lifetimePoints) ?? null
}
