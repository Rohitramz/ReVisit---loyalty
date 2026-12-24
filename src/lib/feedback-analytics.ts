export type FeedbackDimensionKey = "food" | "service" | "ambience" | "value"

export type FeedbackRatings = Record<FeedbackDimensionKey, number>

export type FeedbackMode = "NORMAL" | "ENHANCED"

export type FeedbackMicroIssues = Partial<Record<FeedbackDimensionKey, string[]>>

export type FeedbackTx = {
  membershipId: string
  transactionId: string
  createdAt: Date
  billAmount: number
  overallRating: number // 1-5
  ratings: FeedbackRatings
  favoriteDishIds: string[]
  feedbackMode: FeedbackMode
  issueDishIds: string[]
  microIssues: FeedbackMicroIssues
}

export type MenuItemLite = { id: string; name: string; category?: string | null }

export type FeedbackOverallTrendPoint = {
  date: string // YYYY-MM-DD
  avgOverall: number | null
  feedbackCount: number
}

export type FeedbackDishTrendPoint = {
  date: string // YYYY-MM-DD
  avgOverallWhenMentioned: number | null
  mentions: number
}

export type FeedbackDishStatus = "Promote" | "Monitor" | "Needs attention" | "Mixed" | "Low data"

export type FeedbackDishSampleEvent = {
  transactionId: string
  createdAt: string // YYYY-MM-DD
  overallRating: number
  feedbackMode: FeedbackMode
  ratings: FeedbackRatings
  favoriteDishIds: string[]
  issueDishIds: string[]
  microIssues: FeedbackMicroIssues
}

export type FeedbackDishAnalytics = {
  id: string
  name: string
  category?: string | null

  mentions: number
  foodAvgWhenMentioned: number | null
  foodDeltaWhenMentioned: number | null
  avgOverallWhenMentioned: number | null
  avgBillWhenMentioned: number | null

  dimensionAverages: Array<{ key: FeedbackDimensionKey; label: string; avg: number | null }>
  ratingDistributionWhenMentioned: Array<{ stars: number; count: number }>

  weakestDimension: null | { key: FeedbackDimensionKey; label: string; avg: number | null }
  weakestDimensionDelta: { key: FeedbackDimensionKey; avgDelta: number | null }

  trendDeltaAvgOverall: number | null
  status: FeedbackDishStatus
  statusReason: string

  trendSeries: FeedbackDishTrendPoint[]

  sampleEvents: FeedbackDishSampleEvent[]
}

export type FeedbackAnalyticsResult = {
  overall: {
    avgFood: number | null
    avgService: number | null
    avgAmbience: number | null
    avgValue: number | null
    avgOverall: number | null

    responseRate: number // 0..100
    enhancedShare: number // 0..100
    ratingDistribution: Array<{ stars: number; count: number }>

    weakestDimension: null | { key: FeedbackDimensionKey; label: string; avg: number | null }
    weakestDimensionDelta: { key: FeedbackDimensionKey; avgDelta: number | null }

    trendSeries: FeedbackOverallTrendPoint[]
  }

  dishes: FeedbackDishAnalytics[]

  metadata: {
    rangeDays: number
    minMentions: number
    trendWindowDays: number
    thresholds: {
      promoteAvgOverall: number
      needsAttentionAvgOverall: number
      worseningDeltaAvgOverall: number
      improvingDeltaAvgOverall: number
      lowDriverAvg: number
    }
  }
}

const DIMENSION_LABELS: Record<FeedbackDimensionKey, string> = {
  food: "Food",
  service: "Service",
  ambience: "Ambience",
  value: "Value",
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function isoDate(d: Date) {
  return d.toISOString().split("T")[0]
}

function mean(nums: number[]) {
  if (nums.length === 0) return null
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

function uniqueStringArr(arr: unknown): string[] {
  if (!Array.isArray(arr)) return []
  const out: string[] = []
  for (const v of arr) {
    const s = String(v)
    if (!out.includes(s)) out.push(s)
  }
  return out
}

export function computeFeedbackAnalytics(params: {
  now: Date
  rangeDays: number
  minMentions: number
  events: FeedbackTx[] // feedback submissions in the requested range
  paidVisitsCount: number // eligible EARN visits in the requested range
  menuItemsById: Record<string, MenuItemLite>
}) {
  const { now, rangeDays, minMentions, events, paidVisitsCount, menuItemsById } = params

  const safeRangeDays = clamp(rangeDays, 7, 365)
  const safeMinMentions = clamp(minMentions, 1, 25)

  const trendWindowDays = Math.min(30, safeRangeDays)
  const currentWindowFrom = new Date(now.getTime() - trendWindowDays * 24 * 60 * 60 * 1000)
  const prevWindowFrom = new Date(currentWindowFrom.getTime() - trendWindowDays * 24 * 60 * 60 * 1000)

  const promoteAvgOverall = 4.1
  const needsAttentionAvgOverall = 3.4
  const worseningDeltaAvgOverall = -0.25
  const improvingDeltaAvgOverall = 0.25
  const lowDriverAvg = 3.2

  const rangeFrom = new Date(now.getTime() - safeRangeDays * 24 * 60 * 60 * 1000)

  // Bucketize for trend charts (max 6 points)
  const maxBuckets = 6
  const stepDays = Math.max(7, Math.ceil(safeRangeDays / maxBuckets))
  const buckets: Array<{ start: Date; end: Date; label: string }> = []
  for (let i = 0; i < maxBuckets; i++) {
    const start = new Date(rangeFrom.getTime() + i * stepDays * 24 * 60 * 60 * 1000)
    if (start >= now) break
    const end = new Date(Math.min(now.getTime(), start.getTime() + stepDays * 24 * 60 * 60 * 1000))
    if (end <= start) continue
    buckets.push({ start, end, label: isoDate(start) })
  }
  if (buckets.length === 0) {
    buckets.push({ start: rangeFrom, end: now, label: isoDate(rangeFrom) })
  }

  // --- Overall aggregation (per feedback transaction) ---
  const starDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>
  let sumFood = 0,
    sumService = 0,
    sumAmbience = 0,
    sumValue = 0,
    sumOverall = 0

  const validEvents = events.filter((e) => e.overallRating >= 1 && e.overallRating <= 5)
  const enhancedCount = validEvents.filter((e) => e.feedbackMode === "ENHANCED").length
  for (const e of validEvents) {
    sumFood += e.ratings.food
    sumService += e.ratings.service
    sumAmbience += e.ratings.ambience
    sumValue += e.ratings.value
    sumOverall += e.overallRating
    starDistribution[e.overallRating] = (starDistribution[e.overallRating] ?? 0) + 1
  }

  const feedbackCount = validEvents.length
  const avgFood = feedbackCount > 0 ? sumFood / feedbackCount : null
  const avgService = feedbackCount > 0 ? sumService / feedbackCount : null
  const avgAmbience = feedbackCount > 0 ? sumAmbience / feedbackCount : null
  const avgValue = feedbackCount > 0 ? sumValue / feedbackCount : null
  const avgOverall = feedbackCount > 0 ? sumOverall / feedbackCount : null

  const responseRate = paidVisitsCount > 0 ? (feedbackCount / paidVisitsCount) * 100 : 0
  const enhancedShare = feedbackCount > 0 ? (enhancedCount / feedbackCount) * 100 : 0

  const overallDimAvgsCurrent = {
    food: mean(validEvents.filter((e) => e.createdAt >= currentWindowFrom).map((e) => e.ratings.food)),
    service: mean(validEvents.filter((e) => e.createdAt >= currentWindowFrom).map((e) => e.ratings.service)),
    ambience: mean(validEvents.filter((e) => e.createdAt >= currentWindowFrom).map((e) => e.ratings.ambience)),
    value: mean(validEvents.filter((e) => e.createdAt >= currentWindowFrom).map((e) => e.ratings.value)),
  }
  const overallDimAvgsPrev = {
    food: mean(validEvents.filter((e) => e.createdAt >= prevWindowFrom && e.createdAt < currentWindowFrom).map((e) => e.ratings.food)),
    service: mean(
      validEvents.filter((e) => e.createdAt >= prevWindowFrom && e.createdAt < currentWindowFrom).map((e) => e.ratings.service)
    ),
    ambience: mean(
      validEvents
        .filter((e) => e.createdAt >= prevWindowFrom && e.createdAt < currentWindowFrom)
        .map((e) => e.ratings.ambience)
    ),
    value: mean(
      validEvents
        .filter((e) => e.createdAt >= prevWindowFrom && e.createdAt < currentWindowFrom)
        .map((e) => e.ratings.value)
    ),
  }

  let weakestDimensionKey: FeedbackDimensionKey = "food"
  let weakestDimensionAvg: number | null = overallDimAvgsCurrent.food
  for (const key of ["food", "service", "ambience", "value"] as FeedbackDimensionKey[]) {
    const v = overallDimAvgsCurrent[key]
    if (v == null) continue
    if (weakestDimensionAvg == null || v < weakestDimensionAvg) {
      weakestDimensionAvg = v
      weakestDimensionKey = key
    }
  }

  const prevWeakestAvg = overallDimAvgsPrev[weakestDimensionKey]
  const weakestDimensionDeltaAvg =
    weakestDimensionAvg != null && prevWeakestAvg != null ? weakestDimensionAvg - prevWeakestAvg : null

  const overallTrendSeries: FeedbackOverallTrendPoint[] = buckets.map((b) => {
    const inBucket = validEvents.filter((e) => e.createdAt >= b.start && e.createdAt < b.end)
    const count = inBucket.length
    const avg = count > 0 ? inBucket.reduce((sum, e) => sum + e.overallRating, 0) / count : null
    return { date: b.label, avgOverall: avg != null ? Math.round(avg * 10) / 10 : null, feedbackCount: count }
  })

  // --- Dish aggregation ---
  type DishAgg = {
    mentions: number
    favoriteMentionsCurrent: number
    issueMentionsCurrent: number
    sumOverall: number
    sumBill: number
    sumDims: Record<FeedbackDimensionKey, number>
    // current/prev windows for classification
    sumOverallCurrent: number
    mentionsCurrent: number
    sumOverallPrev: number
    mentionsPrev: number
    sumDimsCurrent: Record<FeedbackDimensionKey, number>
    mentionsCurrentForDims: number
    sumDimsPrev: Record<FeedbackDimensionKey, number>
    mentionsPrevForDims: number
    // bucket series
    bucketSumOverall: number[]
    bucketMentions: number[]
    starDistribution: Record<number, number>

    // raw examples for drill-down
    sampleEvents: FeedbackDishSampleEvent[]
  }

  const dishAggs = new Map<string, DishAgg>()

  function ensureDish(dishId: string) {
    if (dishAggs.has(dishId)) return
    dishAggs.set(dishId, {
      mentions: 0,
      favoriteMentionsCurrent: 0,
      issueMentionsCurrent: 0,
      sumOverall: 0,
      sumBill: 0,
      sumDims: { food: 0, service: 0, ambience: 0, value: 0 },
      sumOverallCurrent: 0,
      mentionsCurrent: 0,
      sumOverallPrev: 0,
      mentionsPrev: 0,
      sumDimsCurrent: { food: 0, service: 0, ambience: 0, value: 0 },
      mentionsCurrentForDims: 0,
      sumDimsPrev: { food: 0, service: 0, ambience: 0, value: 0 },
      mentionsPrevForDims: 0,
      bucketSumOverall: Array(buckets.length).fill(0),
      bucketMentions: Array(buckets.length).fill(0),
      starDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      sampleEvents: [],
    })
  }

  // Expand each feedback tx into mention events per dish.
  for (const tx of validEvents) {
    const dishIds = uniqueStringArr([...(tx.favoriteDishIds ?? []), ...(tx.issueDishIds ?? [])]).filter(Boolean)
    if (dishIds.length === 0) continue

    for (const dishId of dishIds) {
      ensureDish(dishId)
      const agg = dishAggs.get(dishId)!

      const isFavorite = tx.favoriteDishIds.includes(dishId)
      const isIssue = tx.feedbackMode === "ENHANCED" && tx.issueDishIds.includes(dishId)

      agg.mentions += 1
      agg.sumOverall += tx.overallRating
      agg.sumBill += tx.billAmount
      agg.sumDims.food += tx.ratings.food
      agg.sumDims.service += tx.ratings.service
      agg.sumDims.ambience += tx.ratings.ambience
      agg.sumDims.value += tx.ratings.value

      const isCurrent = tx.createdAt >= currentWindowFrom
      const isPrev = tx.createdAt >= prevWindowFrom && tx.createdAt < currentWindowFrom
      if (isCurrent) {
        agg.sumOverallCurrent += tx.overallRating
        agg.mentionsCurrent += 1
        if (isFavorite) agg.favoriteMentionsCurrent += 1
        if (isIssue) agg.issueMentionsCurrent += 1
        agg.sumDimsCurrent.food += tx.ratings.food
        agg.sumDimsCurrent.service += tx.ratings.service
        agg.sumDimsCurrent.ambience += tx.ratings.ambience
        agg.sumDimsCurrent.value += tx.ratings.value
        agg.mentionsCurrentForDims += 1
      } else if (isPrev) {
        agg.sumOverallPrev += tx.overallRating
        agg.mentionsPrev += 1
        // For prev-window we only need food deltas; we can keep the issue counts as current-only.
        agg.sumDimsPrev.food += tx.ratings.food
        agg.sumDimsPrev.service += tx.ratings.service
        agg.sumDimsPrev.ambience += tx.ratings.ambience
        agg.sumDimsPrev.value += tx.ratings.value
        agg.mentionsPrevForDims += 1
      }

      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i]
        if (tx.createdAt >= b.start && tx.createdAt < b.end) {
          agg.bucketSumOverall[i] += tx.overallRating
          agg.bucketMentions[i] += 1
          break
        }
      }
      agg.starDistribution[tx.overallRating] = (agg.starDistribution[tx.overallRating] ?? 0) + 1

      // Keep a small, recent sample for UI drill-down.
      // We will trim further when constructing the final per-dish rows.
      agg.sampleEvents.push({
        transactionId: tx.transactionId,
        createdAt: isoDate(tx.createdAt),
        overallRating: tx.overallRating,
        feedbackMode: tx.feedbackMode,
        ratings: tx.ratings,
        favoriteDishIds: tx.favoriteDishIds,
        issueDishIds: tx.issueDishIds,
        microIssues: tx.microIssues,
      })
    }
  }

  // Build dish analytics rows for the top dishes by mentions
  const dishIdsByMentions = [...dishAggs.entries()]
    .sort((a, b) => b[1].mentions - a[1].mentions)
    .map(([id]) => id)

  const topLimit = 30
  const dishIdsToReturn = dishIdsByMentions.slice(0, topLimit)

  const dishes: FeedbackDishAnalytics[] = dishIdsToReturn.map((dishId) => {
    const agg = dishAggs.get(dishId)!
    const dishMeta = menuItemsById[dishId]

    const mentions = agg.mentions
    const avgOverallWhenMentioned = mentions > 0 ? agg.sumOverall / mentions : null
    const avgBillWhenMentioned = mentions > 0 ? agg.sumBill / mentions : null

    const dimAvgs = {
      food: agg.mentions > 0 ? agg.sumDims.food / agg.mentions : null,
      service: agg.mentions > 0 ? agg.sumDims.service / agg.mentions : null,
      ambience: agg.mentions > 0 ? agg.sumDims.ambience / agg.mentions : null,
      value: agg.mentions > 0 ? agg.sumDims.value / agg.mentions : null,
    } as Record<FeedbackDimensionKey, number | null>

    const dimensionAverages = (["food", "service", "ambience", "value"] as FeedbackDimensionKey[]).map((key) => ({
      key,
      label: DIMENSION_LABELS[key],
      avg: dimAvgs[key] != null ? Math.round(dimAvgs[key]! * 10) / 10 : null,
    }))

    const ratingDistributionWhenMentioned = [1, 2, 3, 4, 5].map((stars) => ({
      stars,
      count: agg.starDistribution[stars] ?? 0,
    }))

    let weakestKey: FeedbackDimensionKey = "food"
    let weakestAvg: number | null = dimAvgs.food
    for (const key of ["food", "service", "ambience", "value"] as FeedbackDimensionKey[]) {
      const v = dimAvgs[key]
      if (v == null) continue
      if (weakestAvg == null || v < weakestAvg) {
        weakestAvg = v
        weakestKey = key
      }
    }

    const avgOverallCurrent = agg.mentionsCurrent > 0 ? agg.sumOverallCurrent / agg.mentionsCurrent : null
    const avgOverallPrev = agg.mentionsPrev > 0 ? agg.sumOverallPrev / agg.mentionsPrev : null
    const trendDeltaAvgOverall = avgOverallCurrent != null && avgOverallPrev != null ? avgOverallCurrent - avgOverallPrev : null

    const foodAvgCurrent = agg.mentionsCurrent > 0 ? agg.sumDimsCurrent.food / agg.mentionsCurrent : null
    const foodAvgPrev = agg.mentionsPrev > 0 ? agg.sumDimsPrev.food / agg.mentionsPrev : null
    const foodDeltaWhenMentioned = foodAvgCurrent != null && foodAvgPrev != null ? foodAvgCurrent - foodAvgPrev : null

    const avgWeakestCurrent =
      agg.mentionsCurrentForDims > 0 ? agg.sumDimsCurrent[weakestKey] / agg.mentionsCurrentForDims : null
    const avgWeakestPrev =
      agg.mentionsPrevForDims > 0 ? agg.sumDimsPrev[weakestKey] / agg.mentionsPrevForDims : null
    const weakestDimensionDeltaAvg =
      avgWeakestCurrent != null && avgWeakestPrev != null ? avgWeakestCurrent - avgWeakestPrev : null

    let status: FeedbackDishStatus = "Monitor"
    let statusReason = "Food ratings look acceptable right now."
    if (mentions < safeMinMentions) {
      status = "Low data"
      statusReason = `Not enough mentions in this window (min: ${safeMinMentions}).`
    } else if (
      agg.issueMentionsCurrent > 0
    ) {
      status = "Needs attention"
      statusReason = "Customers marked this dish as an issue (Enhanced feedback)."
    } else if (foodAvgCurrent != null && (foodAvgCurrent <= needsAttentionAvgOverall || (foodDeltaWhenMentioned != null && foodDeltaWhenMentioned <= worseningDeltaAvgOverall))) {
      status = "Mixed"
      statusReason =
        `Food rating is weak (${Math.round(foodAvgCurrent * 10) / 10}/5` +
        `${foodDeltaWhenMentioned == null ? "" : `, Δ ${foodDeltaWhenMentioned > 0 ? "+" : ""}${Math.round(foodDeltaWhenMentioned * 10) / 10}`})` +
        ` while it was selected as a favourite.`
    } else if (
      foodAvgCurrent != null &&
      foodAvgCurrent >= promoteAvgOverall &&
      (foodDeltaWhenMentioned == null || foodDeltaWhenMentioned >= improvingDeltaAvgOverall)
    ) {
      status = "Promote"
      statusReason = "Food rating is strong and stable/improving."
    }

    const trendSeries: FeedbackDishTrendPoint[] = buckets.map((b, idx) => {
      const m = agg.bucketMentions[idx]
      const avg = m > 0 ? agg.bucketSumOverall[idx] / m : null
      return {
        date: b.label,
        avgOverallWhenMentioned: avg != null ? Math.round(avg * 10) / 10 : null,
        mentions: m,
      }
    })

    const sampleEvents = [...agg.sampleEvents]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8)

    return {
      id: dishId,
      name: dishMeta?.name ?? "Unknown dish",
      category: dishMeta?.category ?? null,

      mentions,
      foodAvgWhenMentioned: dimAvgs.food != null ? Math.round(dimAvgs.food * 10) / 10 : null,
      foodDeltaWhenMentioned: foodDeltaWhenMentioned != null ? Math.round(foodDeltaWhenMentioned * 10) / 10 : null,
      avgOverallWhenMentioned: avgOverallWhenMentioned != null ? Math.round(avgOverallWhenMentioned * 10) / 10 : null,
      avgBillWhenMentioned: avgBillWhenMentioned != null ? Math.round(avgBillWhenMentioned) : null,

      dimensionAverages,
      ratingDistributionWhenMentioned,

      weakestDimension: weakestAvg == null ? null : { key: weakestKey, label: DIMENSION_LABELS[weakestKey], avg: weakestAvg != null ? Math.round(weakestAvg * 10) / 10 : null },
      weakestDimensionDelta: { key: weakestKey, avgDelta: weakestDimensionDeltaAvg != null ? Math.round(weakestDimensionDeltaAvg * 10) / 10 : null },

      trendDeltaAvgOverall: trendDeltaAvgOverall != null ? Math.round(trendDeltaAvgOverall * 10) / 10 : null,
      status,
      statusReason,
      trendSeries,
      sampleEvents,
    }
  })

  // Provide a stable ordering for the table
  const statusRank: Record<FeedbackDishStatus, number> = {
    "Needs attention": 0,
    Mixed: 1,
    "Low data": 2,
    Monitor: 3,
    Promote: 4,
  }
  dishes.sort((a, b) => {
    const ra = statusRank[a.status]
    const rb = statusRank[b.status]
    if (ra !== rb) return ra - rb
    if ((b.mentions ?? 0) !== (a.mentions ?? 0)) return (b.mentions ?? 0) - (a.mentions ?? 0)
    return (b.avgOverallWhenMentioned ?? -1) - (a.avgOverallWhenMentioned ?? -1)
  })

  const weakestDimensionOverall = (() => {
    const current = weakestDimensionKey
    return {
      key: current,
      label: DIMENSION_LABELS[current],
      avg: weakestDimensionAvg != null ? Math.round(weakestDimensionAvg * 10) / 10 : null,
    }
  })()

  const ratingDistribution = [1, 2, 3, 4, 5].map((stars) => ({
    stars,
    count: starDistribution[stars] ?? 0,
  }))

  return {
    overall: {
      avgFood: avgFood != null ? Math.round(avgFood * 10) / 10 : null,
      avgService: avgService != null ? Math.round(avgService * 10) / 10 : null,
      avgAmbience: avgAmbience != null ? Math.round(avgAmbience * 10) / 10 : null,
      avgValue: avgValue != null ? Math.round(avgValue * 10) / 10 : null,
      avgOverall: avgOverall != null ? Math.round(avgOverall * 10) / 10 : null,
      responseRate: Math.round(responseRate * 10) / 10,
      enhancedShare: Math.round(enhancedShare * 10) / 10,
      ratingDistribution,
      weakestDimension: weakestDimensionAvg == null ? null : weakestDimensionOverall,
      weakestDimensionDelta: {
        key: weakestDimensionKey,
        avgDelta: weakestDimensionDeltaAvg != null ? Math.round(weakestDimensionDeltaAvg * 10) / 10 : null,
      },
      trendSeries: overallTrendSeries,
    },
    dishes,
    metadata: {
      rangeDays: safeRangeDays,
      minMentions: safeMinMentions,
      trendWindowDays,
      thresholds: {
        promoteAvgOverall,
        needsAttentionAvgOverall,
        worseningDeltaAvgOverall,
        improvingDeltaAvgOverall,
        lowDriverAvg,
      },
    },
  } satisfies FeedbackAnalyticsResult
}

