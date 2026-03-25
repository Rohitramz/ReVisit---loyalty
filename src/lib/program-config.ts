import type { TierDef } from "@/lib/tiers"

export type TierConfigValidation =
  | { ok: true; tiers: TierDef[] }
  | { ok: false; error: string }

/**
 * Validates tierConfig JSON for PATCH /program. Returns normalized tiers or an error.
 */
export function validateTierConfigJson(raw: string | null | undefined): TierConfigValidation {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { ok: true, tiers: [] }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(String(raw))
  } catch {
    return { ok: false, error: "tierConfig must be valid JSON." }
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, error: "tierConfig must be a JSON array of tiers." }
  }
  if (parsed.length === 0) {
    return { ok: false, error: "tierConfig array cannot be empty when provided." }
  }
  const tiers: TierDef[] = []
  for (let i = 0; i < parsed.length; i++) {
    const row = parsed[i] as Record<string, unknown>
    if (!row || typeof row !== "object") {
      return { ok: false, error: `tierConfig[${i}] must be an object.` }
    }
    const name = row.name
    if (typeof name !== "string" || !name.trim()) {
      return { ok: false, error: `tierConfig[${i}].name must be a non-empty string.` }
    }
    const minPoints = Number(row.minPoints)
    const multiplier = Number(row.multiplier)
    if (!Number.isFinite(minPoints) || minPoints < 0) {
      return { ok: false, error: `tierConfig[${i}].minPoints must be a number ≥ 0.` }
    }
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      return { ok: false, error: `tierConfig[${i}].multiplier must be a number > 0.` }
    }
    tiers.push({
      name: name.trim(),
      minPoints,
      multiplier,
      color: "bg-gray-200",
      textColor: "text-gray-700",
    })
  }
  const sorted = [...tiers].sort((a, b) => a.minPoints - b.minPoints)
  if (sorted[0].minPoints !== 0) {
    return { ok: false, error: "Lowest tier must have minPoints: 0." }
  }
  return { ok: true, tiers: sorted }
}
