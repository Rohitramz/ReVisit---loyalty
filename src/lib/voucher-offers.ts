/**
 * Campaign windows, per-claim code expiry (IST), and owner preview copy for voucher offers.
 */

import { describeOfferType, parseOfferRules, type OfferRules } from "@/lib/offer-rules"

export type CodeValidityKind = "TODAY_EOD" | "HOURS_24" | "DAYS" | "CUSTOM_DAYS"

export type CampaignEndsKind = "NEVER" | "AT_DATE" | "DAYS_FROM_PUBLISH"

export type OfferRulesExtended = OfferRules & {
  maxDiscountCap?: number
  codeValidity?: {
    kind: CodeValidityKind
    /** Used when kind is DAYS (preset) or CUSTOM_DAYS */
    days?: number
  }
  campaign?: {
    ends: CampaignEndsKind
    /** YYYY-MM-DD when ends === AT_DATE */
    endDate?: string
    /** When ends === DAYS_FROM_PUBLISH */
    runDays?: number
  }
}

/** 23:59:59.999 IST as UTC Date */
export function istEndOfDayToUtc(y: number, m: number, day: number): Date {
  return new Date(Date.UTC(y, m - 1, day, 18, 29, 59, 999))
}

export function getISTCalendarParts(d: Date): { y: number; m: number; day: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const parts = fmt.formatToParts(d)
  const y = Number(parts.find((p) => p.type === "year")?.value)
  const m = Number(parts.find((p) => p.type === "month")?.value)
  const day = Number(parts.find((p) => p.type === "day")?.value)
  return { y, m, day }
}

function addCalendarDaysIST(from: Date, daysToAdd: number): { y: number; m: number; day: number } {
  const p = getISTCalendarParts(from)
  const mid = Date.UTC(p.y, p.m - 1, p.day, 12, 0, 0)
  const d = new Date(mid)
  d.setUTCDate(d.getUTCDate() + daysToAdd)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/**
 * When a customer claims at `claimedAt`, when must staff redeem by?
 */
export function computeCodeExpiresAt(claimedAt: Date, rules: OfferRulesExtended): Date | null {
  const cv = rules.codeValidity
  if (!cv?.kind) return null

  switch (cv.kind) {
    case "TODAY_EOD": {
      const p = getISTCalendarParts(claimedAt)
      return istEndOfDayToUtc(p.y, p.m, p.day)
    }
    case "HOURS_24":
      return new Date(claimedAt.getTime() + 24 * 60 * 60 * 1000)
    case "DAYS": {
      const n = cv.days ?? 7
      const end = addCalendarDaysIST(claimedAt, n)
      return istEndOfDayToUtc(end.y, end.m, end.day)
    }
    case "CUSTOM_DAYS": {
      const n = Math.min(90, Math.max(1, Math.floor(cv.days ?? 7)))
      const end = addCalendarDaysIST(claimedAt, n)
      return istEndOfDayToUtc(end.y, end.m, end.day)
    }
    default:
      return null
  }
}

/** Compute Offer.startsAt / endsAt when owner publishes */
export function computeCampaignWindow(
  publishAt: Date,
  rules: OfferRulesExtended
): { startsAt: Date | null; endsAt: Date | null } {
  const c = rules.campaign
  if (!c || c.ends === "NEVER" || c.ends === undefined) {
    return { startsAt: null, endsAt: null }
  }
  if (c.ends === "AT_DATE" && c.endDate) {
    const m = c.endDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (m) {
      const y = Number(m[1])
      const mo = Number(m[2])
      const d = Number(m[3])
      return { startsAt: null, endsAt: istEndOfDayToUtc(y, mo, d) }
    }
  }
  if (c.ends === "DAYS_FROM_PUBLISH" && c.runDays != null && c.runDays > 0) {
    const end = addCalendarDaysIST(publishAt, Math.floor(c.runDays))
    return { startsAt: null, endsAt: istEndOfDayToUtc(end.y, end.m, end.day) }
  }
  return { startsAt: null, endsAt: null }
}

export function parseOfferRulesExtended(rulesJson: string | null | undefined): OfferRulesExtended {
  if (!rulesJson) return {}
  try {
    const r = JSON.parse(rulesJson) as Record<string, unknown>
    const base = { ...parseOfferRules(rulesJson) } as OfferRulesExtended
    if (r.codeValidity && typeof r.codeValidity === "object") {
      const cv = r.codeValidity as Record<string, unknown>
      base.codeValidity = {
        kind: (cv.kind as CodeValidityKind) ?? "DAYS",
        days: cv.days != null ? Number(cv.days) : undefined,
      }
    }
    if (r.campaign && typeof r.campaign === "object") {
      const c = r.campaign as Record<string, unknown>
      base.campaign = {
        ends: (c.ends as CampaignEndsKind) ?? "NEVER",
        endDate: c.endDate != null ? String(c.endDate) : undefined,
        runDays: c.runDays != null ? Number(c.runDays) : undefined,
      }
    }
    return base
  } catch {
    return {}
  }
}

/** Plain-language lines for owner preview and customer subtext */
export function buildOfferPreviewLines(input: {
  type: string
  value: number | null
  rules: OfferRulesExtended
}): string[] {
  const lines: string[] = []
  const r = input.rules
  const desc = describeOfferType(input.type, input.value)
  lines.push(`Offer: ${desc}`)

  if (r.minBill != null && r.minBill > 0) {
    lines.push(`Minimum bill ₹${r.minBill}`)
  }
  if (input.type === "PERCENT_OFF" && r.maxDiscountCap != null && r.maxDiscountCap > 0) {
    lines.push(`Discount capped at ₹${r.maxDiscountCap}`)
  }

  const cv = r.codeValidity
  if (cv?.kind === "TODAY_EOD") lines.push("Code valid until end of today (India time)")
  else if (cv?.kind === "HOURS_24") lines.push("Code valid for 24 hours after claim")
  else if (cv?.kind === "DAYS") lines.push(`Code valid for ${cv.days ?? 7} calendar days after claim`)
  else if (cv?.kind === "CUSTOM_DAYS") lines.push(`Code valid for ${cv.days ?? 7} calendar days after claim`)
  else lines.push("Code valid for 7 calendar days after claim (default)")

  const c = r.campaign
  if (!c || c.ends === "NEVER") lines.push("Campaign runs until you turn it off")
  else if (c.ends === "AT_DATE" && c.endDate) lines.push(`Campaign ends on ${c.endDate} (end of day IST)`)
  else if (c.ends === "DAYS_FROM_PUBLISH" && c.runDays) lines.push(`Campaign runs ${c.runDays} days from publish`)

  if (r.maxUsesTotal != null) lines.push(`Limited to ${r.maxUsesTotal} total claims`)
  if (r.maxUsesPerMember != null && r.maxUsesPerMember > 1) lines.push(`Up to ${r.maxUsesPerMember} claims per customer`)
  return lines
}

export function formatCodeValidityShort(rules: OfferRulesExtended): string {
  const cv = rules.codeValidity
  if (!cv?.kind) return "Use soon at checkout"
  if (cv.kind === "TODAY_EOD") return "Ends tonight"
  if (cv.kind === "HOURS_24") return "24h after claim"
  if (cv.kind === "DAYS") return `${cv.days ?? 7} days to use`
  if (cv.kind === "CUSTOM_DAYS") return `${cv.days ?? 7} days to use`
  return ""
}

/** Shown on customer wallet when the offer has a total cap and spots remain. */
export function urgencyLabel(remaining: number | null, maxTotal: number | undefined | null): string | null {
  if (maxTotal == null || remaining == null) return null
  if (remaining <= 0) return null
  return `Last ${remaining} left`
}
