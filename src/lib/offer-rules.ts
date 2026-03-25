/**
 * Parsed rules stored in Offer.rulesJson (JSON string).
 */
export type OfferRules = {
  minBill?: number
  /** Max redemptions across all customers (optional). */
  maxUsesTotal?: number
  /** Max claims per membership for this offer (default 1). */
  maxUsesPerMember?: number
  /** Max ₹ discount when type is PERCENT_OFF (optional). */
  maxDiscountCap?: number
}

export function parseOfferRules(rulesJson: string | null | undefined): OfferRules {
  if (!rulesJson) return {}
  try {
    const r = JSON.parse(rulesJson) as Record<string, unknown>
    const out: OfferRules = {}
    if (r.minBill !== undefined && r.minBill !== null) out.minBill = Number(r.minBill)
    if (r.maxUsesTotal !== undefined && r.maxUsesTotal !== null) out.maxUsesTotal = Math.max(0, Math.floor(Number(r.maxUsesTotal)))
    if (r.maxUsesPerMember !== undefined && r.maxUsesPerMember !== null) {
      out.maxUsesPerMember = Math.max(1, Math.floor(Number(r.maxUsesPerMember)))
    }
    if (r.maxDiscountCap !== undefined && r.maxDiscountCap !== null) {
      out.maxDiscountCap = Math.max(0, Number(r.maxDiscountCap))
    }
    return out
  } catch {
    return {}
  }
}

/** Human-readable line for wallet / staff UI. */
export function describeOfferType(type: string, value: number | null | undefined): string {
  switch (type) {
    case "PERCENT_OFF":
      return value != null ? `${value}% off` : "Percent off"
    case "FLAT_OFF":
      return value != null ? `₹${value} off` : "Flat discount"
    case "FREE_ITEM":
      return "Free item"
    case "BONUS_POINTS":
      return value != null ? `+${Math.floor(value)} bonus points` : "Bonus points"
    case "DOUBLE_POINTS":
      return "Double points"
    default:
      return type.replace(/_/g, " ")
  }
}
