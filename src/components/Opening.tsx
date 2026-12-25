import { Coffee, Store, WalletCards, ScanLine } from "lucide-react";
export function Opening({ label }: { label: string }) {
  const Icon =
    label === "Owner dashboard"
      ? Store
      : label === "Staff portal"
        ? ScanLine
        : label === "Customer wallet"
          ? WalletCards
          : Coffee;
  return (
    <div className="rv-opening" role="status" aria-live="polite">
      <div>
        <div className="rv-emblem">
          <Icon size={34} strokeWidth={1.65} />
        </div>
        <strong>
          Re<span>Visit</span>
        </strong>
        <p>{label}</p>
        <div className="rv-track" aria-hidden="true" />
      </div>
    </div>
  );
}
