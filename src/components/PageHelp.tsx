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
export function PageHelp({ page }: { page: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [title, text] = guides[page] || guides.Home;
  return <>
    <button type="button" className="rv-help" aria-label={"Help for " + title} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><CircleHelp size={19}/></button>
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
