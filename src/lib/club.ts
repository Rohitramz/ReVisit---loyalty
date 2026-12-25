export type Line = { id: string; name: string; price: number; qty: number };
export type Rule = {
  name: string;
  items: string[];
  target: number;
  rewardId: string;
  enabled: boolean;
  perVisit: boolean;
};
export type Receipt = {
  lines: Line[];
  gross: number;
  discount: number;
  bonus: number;
  stamps: number;
  cycles: number;
  offer?: string;
};
export const menus: [string, string, number][][] = [
  [
    ["Dosa", "Kitchen", 200],
    ["Filter coffee", "Coffee", 120],
    ["Cappuccino", "Coffee", 180],
    ["Toast", "Kitchen", 100],
    ["Grilled sandwich", "Kitchen", 160],
    ["Almond cookie", "Bakery", 80],
    ["Brownie", "Bakery", 140],
    ["Tea", "Tea", 90],
  ],
  [
    ["Miso soup", "Sides", 140],
    ["Matcha latte", "Drinks", 220],
    ["Yuzu soda", "Drinks", 150],
    ["Edamame", "Sides", 160],
    ["Mushroom ramen", "Bowls", 380],
    ["Teriyaki rice", "Bowls", 340],
    ["Gyoza", "Sides", 250],
    ["Mochi", "Dessert", 110],
  ],
  [
    ["Sourdough", "Bread", 240],
    ["Butter croissant", "Pastry", 130],
    ["Pain au chocolat", "Pastry", 170],
    ["Iced coffee", "Drinks", 160],
    ["Cinnamon bun", "Pastry", 120],
    ["Shortbread", "Cookies", 70],
    ["Lemon tart", "Dessert", 180],
    ["Chai", "Drinks", 80],
  ],
];
export const brands = ["Banyan Coffee", "Sora Kitchen", "The Daily Bake"];
export const issues = [
  "Taste",
  "Portion size",
  "Temperature",
  "Freshness",
  "Presentation",
  "Value",
  "Other",
];
export function numberFor(id: string) {
  return id.slice(-10).toUpperCase();
}
export function stampsFor(rule: Rule | null, lines: Line[], balance: number) {
  const n = rule?.enabled
    ? lines.reduce((s, l) => s + (rule.items.includes(l.id) ? l.qty : 0), 0)
    : 0;
  const stamps = rule?.perVisit ? Number(n > 0) : n;
  const cycles =
    rule && stamps ? Math.floor((balance + stamps) / rule.target) : 0;
  return {
    stamps,
    cycles,
    left: balance + stamps - cycles * (rule?.target || 0),
  };
}
import { parseOfferRules } from "./offer-rules";
import { earn } from "./earn";
export function preview(
  lines: Line[],
  store: { currencyUnit: number; pointsPerCurrencyUnit: number },
  multiplier: number,
  offer?: { type: string; value: number | null; rulesJson: string | null },
) {
  const gross = lines.reduce((a, x) => a + x.price * x.qty, 0);
  const rules = parseOfferRules(offer?.rulesJson ?? null),
    v = offer?.value || 0;
  const discount = Math.max(
    0,
    Math.min(
      gross,
      offer?.type === "FLAT_OFF"
        ? v
        : offer?.type === "PERCENT_OFF"
          ? Math.min(
              Math.round((gross * v) / 100),
              rules.maxDiscountCap || Infinity,
            )
          : 0,
    ),
  );
  const net = Math.round((gross - discount) * 100) / 100;
  const points = earn(net, store, multiplier).points;
  const bonus =
    offer?.type === "DOUBLE_POINTS"
      ? points
      : offer?.type === "BONUS_POINTS"
        ? Math.floor(v)
        : 0;
  return { gross, discount, net, points, bonus, minimum: rules.minBill || 0 };
}
export type ItemRating = {
  id: string;
  score: number;
  issue: string;
  favorite: boolean;
};
