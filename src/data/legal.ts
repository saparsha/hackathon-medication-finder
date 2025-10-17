import { BundleLegality } from "../types";

export const countryLegalMap: Record<string, BundleLegality> = {
  TR: {
    rxRequired: true,
    risk: "medium",
    importNote:
      "Personal import capped at 90-day supply. Carry translated prescription and declare at customs.",
    coldChain: true,
    localFees: 45,
  },
  MX: {
    rxRequired: true,
    risk: "medium",
    importNote:
      "U.S. citizens must present passport and prescription. Some GLP-1s restricted to on-site use.",
    coldChain: true,
    localFees: 25,
  },
  PT: {
    rxRequired: true,
    risk: "low",
    importNote:
      "Schengen pharmacy dispensing requires EU-format script. U.S. script often accepted with notarization.",
    coldChain: false,
    localFees: 30,
  },
  FR: {
    rxRequired: true,
    risk: "low",
    importNote:
      "French pharmacies dispense only with EU-format prescriptions; bring translated copy and ID. Personal imports capped at 3 months.",
    coldChain: true,
    localFees: 35,
  },
  BR: {
    rxRequired: true,
    risk: "medium",
    importNote:
      "Brazil enforces ANVISA controls on GLP-1 export. Carry prescription, receipts, and expect customs declaration on return.",
    coldChain: true,
    localFees: 28,
  },
  US: {
    rxRequired: true,
    risk: "low",
    importNote: "Domestic cash pharmacies require valid prescription; prices vary by discount program.",
    coldChain: true,
    localFees: 0,
  },
};

export function getLegalForCountry(code: string): BundleLegality | null {
  return countryLegalMap[code] ?? null;
}
