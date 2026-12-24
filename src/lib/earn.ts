export function earn(
  bill: number,
  rule: { currencyUnit: number; pointsPerCurrencyUnit: number },
  multiplier = 1,
) {
  const base = Math.floor(
    bill * (rule.pointsPerCurrencyUnit / rule.currencyUnit),
  );
  return { base, points: Math.floor(base * multiplier) };
}
