"use client";
import { CircleHelp, X } from "lucide-react";
import { useId, useRef } from "react";

const guides: Record<string, string[]> = {
  overview: ["Owner overview", "See who has visited, how often guests return and what they rate. Open Feedback to read a review, or Customers to find a group to contact."],
  customers: ["Customers", "Filter members by visit history or segment. Open a profile to see activity, or choose an audience for a message."],
  profile: ["Customer profile", "Check the member’s visit history, points and feedback before deciding how to follow up."],
  feedback: ["Feedback", "Search the inbox by guest, dish or comment. Open a visit to see item ratings, reply, flag it as urgent or resolve it. Scroll down to adjust point bonuses and explore trends."],
  offers: ["Offers", "Create a voucher, set its conditions and review active offers. You can attach a voucher to a customer message."],
  rewards: ["Rewards", "Set what customers can claim with points. Check each reward’s cost before making it available."],
  program: ["Loyalty program", "Adjust how guests earn points and move through tiers. Use the preview to see what a visit would earn."],
  messaging: ["Messages", "Choose an audience, write a message and review it before sending. Check the campaign results to see who returned."],
  competitors: ["Competitors", "Compare the restaurant with its peers and review the measures available for each."],
  Staff: ["At the counter", "Scan a card or find the guest by name, phone or card number. Tap each item they ordered, check quantities and record the visit. Verify rewards here and apply any discount at your regular till."],
  Cards: ["Your cards", "Open a café card to check your points, rewards and activity. Use Switch role to view another customer’s wallet."],
  Home: ["Your café", "Show your card at the counter, check stamp progress or open a reward. Return to your cards to choose another café."],
  Activity: ["Activity", "Review visits, points earned and rewards claimed at this café."],
  Rewards: ["Rewards", "Choose an available reward and show its code to staff. Check your balance before claiming."],
  Feedback: ["Rate a visit", "Pick an eligible visit and rate the items you ordered. Add a comment and submit to earn the café’s feedback points."],
  Inbox: ["Inbox", "Read replies and offers from this café. Open a voucher to check its conditions and show the code at the counter."],
  Profile: ["Your profile", "Review your membership details and preferences for this café."],
};
const sectionGuides = {
  messaging: guides.messaging,
  "revenue": ["Total Revenue (Proxy)", "See the value of visits recorded this month. Orders that staff did not log are outside this total."],
  "members": ["Total Members", "See how many guests joined this café’s loyalty programme. Open Customers for the member list and filters."],
  "health": ["Customer health (RFM)", "Gauge engagement from how recently and often guests visited and how much they spent. Open Customers to investigate changes."],
  "coverage": ["Feedback coverage (90d)", "See the share of visits with a review in the last 90 days and how many reviews included enhanced feedback."],
  "food-score": ["Food score (90d)", "See the average food rating over the last 90 days. Open Feedback to find the dishes and visits behind it."],
  "bill": ["Avg Bill Size", "See the average value of recorded visits. Compare it with visit volume to understand changes in revenue."],
  "redemptions": ["Redemptions", "See how many rewards were redeemed across recorded visits."],
  "visits": ["Visit Analytics (Last 30 Days)", "Compare daily visits and identify busy or quiet days over the last month."],
  "tier-mix": ["Tier Distribution", "See the share of members in each loyalty tier. Use Program to review tier rules."],
  "feedback-rewards": ["Feedback rewards", "Choose how many points guests earn for a standard or enhanced review. Save the settings to apply them to future reviews."],
  "time-window": ["Time window", "Choose how far back to look when calculating the feedback charts and dish rankings."],
  "mentions": ["Min mentions", "Require a minimum number of reviews for a dish before it appears in the rankings. Lower this to explore dishes with fewer reviews."],
  "segment-filter": ["Segment (optional)", "Filter the feedback analytics by customer segment to compare how different groups rate visits."],
  "overall": ["Avg Overall", "Read the average overall rating for reviews that match the active filters."],
  "rating-low": ["Lowest rating · recent visits", "Identify the aspect of the visit with the lowest average rating in this view."],
  "dish-count": ["Dish count", "See how many dishes meet the current filters and minimum review count."],
  "overall-trend": ["Overall rating trend", "Follow changes in the average rating over time. Use the date filter to compare a different window."],
  "quick-picks": ["Quick picks", "See which dishes the current reviews suggest investigating or promoting. Open a dish to inspect the evidence."],
  "dish-insights": ["Dish insights", "Compare individual dish ratings and review counts. Open a dish to see trends, issues and recent guest submissions."],
  "rating-dist": ["Rating distribution (when mentioned)", "See how ratings are spread from one to five for reviews that include this dish."],
  "driver": ["Weakest driver", "See which part of the visit received the lowest average rating among reviews that mention this dish."],
  "dish-trend": ["Dish trend", "Track this dish’s ratings over time and look for changes worth investigating."],
  "recent-reviews": ["Recent submissions", "Review the most recent visits that mention this dish and the ratings associated with them."],
  "raw-reviews": ["Raw submissions", "Inspect individual submissions behind the charts, with customer and visit context."],
  "customers-count": ["Members", "See how many people are in the loyalty programme for this café. Use Customer segmentation to find a specific group."],
  "at-risk": ["Needs Attention + Dormant", "See how many members are in the two groups with low or declining engagement. Use those segment filters to find them."],
  "risk-estimate": ["Revenue at risk (90d)", "See the estimated value associated with members whose recent engagement has declined. Use it to prioritise follow-up."],
  "health-dist": ["Health Score distribution", "See how guests are spread across engagement bands to understand where the member base is concentrated."],
  "health-trend": ["Health Score trend over time", "Track how guest engagement has moved across the periods shown."],
  "segmentation": ["Customer segmentation", "Filter or search members, open a guest profile, export the current audience or draft a campaign for it."],
  "voucher-section": ["Voucher offers", "Build an offer, review its rules and manage existing vouchers."],
  "program-builder": ["Program Builder", "Review and save the rules for points, bonuses, tiers and visit milestones."],
  "earn-preview": ["Compare earnings", "Enter a bill and starting balance to see how many points a returning guest would earn under the draft rules."],
  "earning-rules": ["1) Earning rules", "Set how many points guests earn for each amount they spend. Compare earnings shows how the draft rule behaves."],
  "welcome": ["2) Welcome bonus", "Set the points guests receive when they join and choose when those points expire."],
  "tiers": ["3) Tiers", "Choose the point thresholds and earning multipliers that apply as guests move up the loyalty programme."],
  "milestones": ["4) Milestones", "Set a visit target and choose the reward a guest earns when they reach it."],
  "live-preview": ["Live preview", "See how the current draft looks to guests before you save the programme settings."],
  "reward-manager": ["Rewards Manager", "Add rewards guests can redeem with points and manage the existing reward catalogue."],
  "benchmarks": ["Platform Benchmarks", "Review how the café compares with the available reference values and use them to spot areas to investigate."],
  "guest-activity": ["Recent activity", "Review the member’s visit, point and reward history before following up."],
  "guest-rewards": ["Redemptions", "See the rewards this member has claimed and their redemption history."],
  "owner-note": ["Owner note", "Record context for future conversations with this member."],
  "latest-dishes": ["Latest dish ratings", "Read recent customer comments and see what each guest rated. Open All feedback for the complete inbox."],
  "feedback-inbox": ["Feedback inbox", "Search by customer, dish or comment. Open a review to see the dishes ordered, reply to the guest, mark it urgent or resolve it."],
  "dish-audiences": ["Dish audiences", "Find guests who rated a particular dish and use the list to choose who to contact."],
  "loyalty-economics": ["Programme economics", "Review the estimated cost of points and rewards to understand what the programme costs the café."],
  "retention-guest": ["Guest activity", "Review customer activity and the history of offers and messages."],
  "stamp-cards": ["Stamp cards", "Choose qualifying dishes, decide whether to count per item or per visit and set the reward for completing a card."],
  "next-actions": ["Next actions", "Jump straight to feedback, customer follow-up, vouchers, programme settings or rewards."],
  "review-detail": ["Review details", "Read the ratings for each ordered item. Change the review status, leave an internal note or send a reply to the guest."],
  "campaign-compose": ["Compose", "Choose recipients and review the message and any offer before sending."],
  "campaign-automations": ["Automations", "Set up recurring messages for customer activity. Preview the audience before enabling a rule or sending it now."],
  "campaign-performance": ["Performance", "See delivery, engagement, redemptions and return visits for each campaign."],
  "offer-card": ["Offer details", "Check the terms, availability and redemption limit. Use the actions on the card to edit or pause the offer."],
  "reward-card": ["Reward details", "Check how many points this reward costs and whether guests can claim it. Use the actions on the card to edit its settings."],
  "guest-insight": ["Customer insight", "Use the guest’s engagement and visit history to decide whether to follow up."],
};
type HelpProps = { page: string; section?: never } | { section: keyof typeof sectionGuides; page?: never };

export function PageHelp(props: HelpProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const isSection = props.section !== undefined;
  const [title, text] = isSection
    ? sectionGuides[props.section]
    : guides[props.page] || guides.Home;
  return <>
    <button type="button" className={isSection ? "rv-help rv-help-section" : "rv-help rv-help-page"} aria-label={isSection ? "Help for " + title : "What's on this page? " + title} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><CircleHelp size={isSection ? 15 : 18} aria-hidden="true"/>
      {!isSection && <span>What’s on this page?</span>}
    </button>
    <dialog className="rv-guide" ref={dialog} aria-labelledby={id} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <div style={{padding:24}}>
        <div className="flex items-center justify-between gap-3"><strong id={id}>{title}</strong>
          <button type="button" className="rv-help" aria-label="Close help" onClick={() => dialog.current?.close()}><X size={18}/></button>
        </div>
        <p>{text}</p>
      </div>
    </dialog>
  </>;
}
