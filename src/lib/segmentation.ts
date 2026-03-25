/**
 * Percentile-based RFM scoring engine.
 *
 * For each customer we compute raw R (recency), F (frequency-90d), M (monetary-90d).
 * Then we rank every customer *within the restaurant's own population* using percentiles
 * and collapse R/F/M into a single 0-100 Health Score.
 *
 * Segment labels are derived from Health Score bands — no hardcoded bill or visit thresholds.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CustomerRawMetrics = {
  id: string
  recencyDays: number | null
  frequency90d: number
  monetary90d: number
  totalVisits: number
}

export type PercentileScores = {
  R: number
  F: number
  M: number
}

export type ScoredCustomer = {
  id: string
  raw: CustomerRawMetrics
  percentiles: PercentileScores | null
  healthScore: number | null
  segment: SegmentName
}

export const SEGMENT_NAMES = [
  "Champions",
  "Loyal",
  "Promising",
  "Needs Attention",
  "Dormant",
  "New",
] as const

export type SegmentName = (typeof SEGMENT_NAMES)[number]

export const SEGMENT_ORDER: Record<SegmentName, number> = {
  Champions: 0,
  Loyal: 1,
  Promising: 2,
  "Needs Attention": 3,
  Dormant: 4,
  New: 5,
}

// ---------------------------------------------------------------------------
// Raw metrics (per customer)
// ---------------------------------------------------------------------------

export function computeRawMetrics(
  id: string,
  now: Date,
  earnTransactions: Array<{ billAmount: number; createdAt: Date }>
): CustomerRawMetrics {
  // For “historical snapshots” we must ignore transactions that happened after
  // the snapshot time — otherwise recency becomes negative and percentiles drift.
  const txs = [...earnTransactions]
    .filter((t) => t.createdAt.getTime() <= now.getTime())
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  if (txs.length === 0) {
    return { id, recencyDays: null, frequency90d: 0, monetary90d: 0, totalVisits: 0 }
  }
  const lastVisit = txs[0].createdAt
  const recencyDays = Math.floor(
    (now.getTime() - lastVisit.getTime()) / (1000 * 60 * 60 * 24)
  )
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
  const tx90 = txs.filter((t) => t.createdAt >= ninetyDaysAgo)
  return {
    id,
    recencyDays,
    frequency90d: tx90.length,
    monetary90d: tx90.reduce((s, t) => s + (t.billAmount || 0), 0),
    totalVisits: txs.length,
  }
}

// ---------------------------------------------------------------------------
// Percentile helper
// ---------------------------------------------------------------------------

function percentileRank(values: number[], ascending = true): number[] {
  const n = values.length
  if (n === 0) return []
  if (n === 1) return [50]

  const indexed = values.map((v, i) => ({ v, i }))
  indexed.sort((a, b) => (ascending ? a.v - b.v : b.v - a.v))

  const ranks = new Array<number>(n)
  for (let pos = 0; pos < n; pos++) {
    ranks[indexed[pos].i] = Math.round((pos / (n - 1)) * 100)
  }
  return ranks
}

// ---------------------------------------------------------------------------
// Segment from Health Score
// ---------------------------------------------------------------------------

export function segmentFromScore(score: number | null, totalVisits: number): SegmentName {
  if (totalVisits <= 1) return "New"
  if (score === null) return "New"
  if (score >= 80) return "Champions"
  if (score >= 60) return "Loyal"
  if (score >= 40) return "Promising"
  if (score >= 20) return "Needs Attention"
  return "Dormant"
}

// ---------------------------------------------------------------------------
// Small-population fallback (fewer than 8 scoreable customers)
// ---------------------------------------------------------------------------

const WEIGHTS = { R: 0.35, F: 0.35, M: 0.30 } as const

function fallbackScore(raw: CustomerRawMetrics): {
  percentiles: PercentileScores
  healthScore: number
} {
  const rScore = raw.recencyDays === null ? 0 : Math.max(0, Math.min(100, 100 - raw.recencyDays * 1.5))
  const fScore = Math.min(100, raw.frequency90d * 20)
  const mScore = Math.min(100, (raw.monetary90d / 5000) * 100)
  const hs = Math.round(WEIGHTS.R * rScore + WEIGHTS.F * fScore + WEIGHTS.M * mScore)
  return {
    percentiles: { R: Math.round(rScore), F: Math.round(fScore), M: Math.round(mScore) },
    healthScore: Math.max(0, Math.min(100, hs)),
  }
}

// ---------------------------------------------------------------------------
// Main: score & segment the entire population at once
// ---------------------------------------------------------------------------

export function scoreAndSegmentAll(allRaw: CustomerRawMetrics[]): ScoredCustomer[] {
  const newCustomers: CustomerRawMetrics[] = []
  const scoreable: CustomerRawMetrics[] = []

  for (const c of allRaw) {
    if (c.totalVisits <= 1) {
      newCustomers.push(c)
    } else {
      scoreable.push(c)
    }
  }

  const results: ScoredCustomer[] = []

  for (const c of newCustomers) {
    results.push({
      id: c.id,
      raw: c,
      percentiles: null,
      healthScore: null,
      segment: "New",
    })
  }

  if (scoreable.length === 0) return results

  if (scoreable.length < 8) {
    for (const c of scoreable) {
      const fb = fallbackScore(c)
      results.push({
        id: c.id,
        raw: c,
        percentiles: fb.percentiles,
        healthScore: fb.healthScore,
        segment: segmentFromScore(fb.healthScore, c.totalVisits),
      })
    }
    return results
  }

  const recencyValues = scoreable.map((c) => c.recencyDays ?? 9999)
  const freqValues = scoreable.map((c) => c.frequency90d)
  const monValues = scoreable.map((c) => c.monetary90d)

  const rPcts = percentileRank(recencyValues, true)
  const fPcts = percentileRank(freqValues, false)
  const mPcts = percentileRank(monValues, false)

  for (let i = 0; i < scoreable.length; i++) {
    const c = scoreable[i]
    const pcts: PercentileScores = { R: rPcts[i], F: fPcts[i], M: mPcts[i] }
    const hs = Math.round(WEIGHTS.R * pcts.R + WEIGHTS.F * pcts.F + WEIGHTS.M * pcts.M)
    const clamped = Math.max(0, Math.min(100, hs))
    results.push({
      id: c.id,
      raw: c,
      percentiles: pcts,
      healthScore: clamped,
      segment: segmentFromScore(clamped, c.totalVisits),
    })
  }

  return results
}

// ---------------------------------------------------------------------------
// Utility: score distribution buckets for charts
// ---------------------------------------------------------------------------

export function buildScoreDistribution(
  scored: ScoredCustomer[]
): Array<{ bucket: string; min: number; max: number; count: number; segment: SegmentName }> {
  const bands: Array<{ bucket: string; min: number; max: number; segment: SegmentName }> = [
    { bucket: "0-19", min: 0, max: 19, segment: "Dormant" },
    { bucket: "20-39", min: 20, max: 39, segment: "Needs Attention" },
    { bucket: "40-59", min: 40, max: 59, segment: "Promising" },
    { bucket: "60-79", min: 60, max: 79, segment: "Loyal" },
    { bucket: "80-100", min: 80, max: 100, segment: "Champions" },
  ]
  return bands.map((b) => ({
    ...b,
    count: scored.filter(
      (c) => c.healthScore !== null && c.healthScore >= b.min && c.healthScore <= b.max
    ).length,
  }))
}
