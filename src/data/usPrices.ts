interface CashPriceEntry {
  normalizedKey: string;
  displayName: string;
  cashPriceUSD: number;
}

export const usCashPrices: CashPriceEntry[] = [
  {
    normalizedKey: "semaglutide|pen|1mg",
    displayName: "Semaglutide 1 mg pen (GLP-1)",
    cashPriceUSD: 980,
  },
  {
    normalizedKey: "finasteride|tablet|1mg",
    displayName: "Finasteride 1 mg tablet",
    cashPriceUSD: 75,
  },
];

export function lookupUSCashPrice(normalizedKey: string): CashPriceEntry | undefined {
  return usCashPrices.find((entry) => entry.normalizedKey === normalizedKey);
}
