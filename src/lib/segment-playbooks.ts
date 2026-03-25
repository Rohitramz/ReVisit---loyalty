import type { SegmentName } from "./segmentation"

export type CampaignGoalId = "winback" | "vip" | "nudge" | "activate" | "custom"

export type SegmentPlaybook = {
  segment: SegmentName
  scoreRange: string
  systemLogic: string[]
  marketingPrinciples: string[]
  suggestedOffers: string[]
  channelTip: string
  mockTargeting: string
  defaultCampaignName: string
  defaultOffer: string
  defaultValidity: string
  defaultCta: string
  recommendedGoal: CampaignGoalId
}

const PLAYBOOKS: Record<SegmentName, SegmentPlaybook> = {
  Champions: {
    segment: "Champions",
    scoreRange: "Health Score 80-100",
    systemLogic: [
      "Top ~20% of your guest base by combined recency, visit frequency, and spend — scored relative to your own customers, not an industry benchmark.",
      "They visited recently, come often, and their spend is strong. These are the guests who keep your revenue stable.",
    ],
    marketingPrinciples: [
      "Recognition over discount: perks, first access, surprise upgrades.",
      "Reinforce their existing visit rhythm — don't disrupt what works.",
      "Invite referrals or feedback; they're your most likely advocates.",
    ],
    suggestedOffers: [
      "Complimentary chef's choice or drink (cost-capped)",
      "VIP-only preview night or new menu tasting",
      "Bonus points multiplier on next two visits",
    ],
    channelTip: "WhatsApp or SMS for a personal, grateful tone. Keep it short.",
    mockTargeting: "Members with Health Score 80+ who match your current table filters.",
    defaultCampaignName: "Champions — thank-you & perk",
    defaultOffer: "Complimentary chef's choice on your next visit (on the house)",
    defaultValidity: "Redeem within 10 days",
    defaultCta: "Show this message at checkout",
    recommendedGoal: "vip",
  },
  Loyal: {
    segment: "Loyal",
    scoreRange: "Health Score 60-79",
    systemLogic: [
      "Solid repeat behaviour — they rank in the upper-middle of your guest base for recency, frequency, and spend.",
      "They visit regularly even if not at the very top. Small habit-reinforcing nudges keep them returning.",
    ],
    marketingPrinciples: [
      "Light incentives: upsell bundles, loyalty milestones, daypart bridges.",
      "Celebrate visit counts ('You're one away from a reward').",
      "Avoid heavy discounting — it trains them to wait for promos.",
    ],
    suggestedOffers: [
      "Free side or dessert after Nth visit this month",
      "₹X off when you bring a friend",
      "Bonus points for weekday visits",
    ],
    channelTip: "SMS works well for short, day-bounded nudges.",
    mockTargeting: "Loyal segment (score 60-79) filtered by your table settings.",
    defaultCampaignName: "Loyal — habit & upsell",
    defaultOffer: "Free side on bills over ₹[X] this week",
    defaultValidity: "Valid through Sunday",
    defaultCta: "Show this SMS at payment",
    recommendedGoal: "nudge",
  },
  Promising: {
    segment: "Promising",
    scoreRange: "Health Score 40-59",
    systemLogic: [
      "Middle of the pack — enough positive signal to invest in, but not yet a strong habit.",
      "Good cohort for experiments: new menu hooks, daypart offers, social proof.",
    ],
    marketingPrinciples: [
      "One concrete reason to return (new dish, limited-time offer, event).",
      "Low-friction ask — keep the message to one screen.",
      "Speed matters: a timely nudge before they cool off.",
    ],
    suggestedOffers: [
      "BOGO starter on slow nights",
      "Starter for ₹1 with mains this Thursday",
      "Check-in on social for a surprise at the table",
    ],
    channelTip: "WhatsApp with a photo of the dish converts well. SMS for urgency.",
    mockTargeting: "Promising guests (score 40-59) matching your active filters.",
    defaultCampaignName: "Promising — hook the next visit",
    defaultOffer: "Two-for-one starters on Tue–Wed evenings",
    defaultValidity: "This week only",
    defaultCta: "Mention code NEXT at the door",
    recommendedGoal: "nudge",
  },
  "Needs Attention": {
    segment: "Needs Attention",
    scoreRange: "Health Score 20-39",
    systemLogic: [
      "Below-average engagement: their visit recency, frequency, or spend has fallen relative to peers.",
      "Still reachable — offers should feel timely and personal, not desperate.",
    ],
    marketingPrinciples: [
      "Acknowledge absence lightly ('We'd love to host you again').",
      "Deadline-driven perk with easy redemption.",
      "If they return, capture a quick feedback note.",
    ],
    suggestedOffers: [
      "We-miss-you flat discount on next bill",
      "Free dessert + priority seating if they book tonight",
      "Comeback voucher stackable with loyalty points",
    ],
    channelTip: "SMS for urgency; one reminder max inside the validity window.",
    mockTargeting: "Needs Attention (score 20-39) intersected with your table filters.",
    defaultCampaignName: "Needs Attention — gentle win-back",
    defaultOffer: "15% off your next bill (max ₹[X])",
    defaultValidity: "Valid within 8 days",
    defaultCta: "Reply BACK or show this SMS",
    recommendedGoal: "winback",
  },
  Dormant: {
    segment: "Dormant",
    scoreRange: "Health Score 0-19",
    systemLogic: [
      "Lowest engagement tier — long inactivity, low frequency, or negligible recent spend.",
      "Highest friction to re-engage. Stronger incentive and a clear 'why now' are usually required.",
    ],
    marketingPrinciples: [
      "Lead with what's new since they left (menu, chef, hours, delivery).",
      "One bold offer beats ten small ones.",
      "Plan a second touch if they don't respond — but space them out.",
    ],
    suggestedOffers: [
      "High flat discount or free entrée on comeback visit",
      "'We'll buy your starter on your first return'",
      "Limited VIP comeback night invitation",
    ],
    channelTip: "Email or WhatsApp for the story; SMS as a short teaser + link.",
    mockTargeting: "Dormant guests (score 0-19) combined with your current filters.",
    defaultCampaignName: "Dormant — comeback story",
    defaultOffer: "50% off mains on your first return visit (cap ₹[X])",
    defaultValidity: "Book or visit within 14 days",
    defaultCta: "Use code RETURN at checkout",
    recommendedGoal: "winback",
  },
  New: {
    segment: "New",
    scoreRange: "0-1 visits (not yet scored)",
    systemLogic: [
      "Joined the program or completed at most one paid visit.",
      "Activation cohort — messaging should explain value and remove first-trip friction.",
    ],
    marketingPrinciples: [
      "Welcome narrative + single stepping stone ('Your first visit unlocks…').",
      "Staff readiness: greet as members, explain redemption.",
      "Avoid VIP language — they haven't built a rhythm yet.",
    ],
    suggestedOffers: [
      "First-visit welcome item or bonus points lump",
      "Low minimum spend to unlock a reward",
      "Bring-a-friend doubler on first outing",
    ],
    channelTip: "SMS/WhatsApp with a visual menu link converts well for first-timers.",
    mockTargeting: "New members (0-1 visits) — the 'no score yet' rows.",
    defaultCampaignName: "New — first paid visit activation",
    defaultOffer: "Welcome dessert on your first dine-in bill",
    defaultValidity: "Redeem within 21 days of signup",
    defaultCta: "Show this + phone number at host stand",
    recommendedGoal: "activate",
  },
}

export function getSegmentPlaybook(segment: string): SegmentPlaybook {
  return PLAYBOOKS[segment as SegmentName] ?? PLAYBOOKS["Promising"]
}

export function allPlaybookSegmentNames(): SegmentName[] {
  return Object.keys(PLAYBOOKS) as SegmentName[]
}
