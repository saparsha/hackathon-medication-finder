export type ControlledSubstanceFlag = "controlled" | "non_controlled";

export interface NormalizedDrug {
  substance: string;
  brandMaybe?: string;
  form: string;
  strength: string;
  class: string;
  atc?: string;
  aliases?: string[];
}

export interface PriceRow {
  id: string;
  jobId: string;
  country: string;
  city: string;
  pharmacy: string;
  domain: string;
  url: string;
  normalized: NormalizedDrug;
  packSize: string;
  priceLocal: number;
  currency: string;
  priceUSD: number;
  parser: string;
  parserSuccessRate?: number;
  parserLatencyMs?: number;
  timestamp: string;
  lowConfidence?: boolean;
  notes?: string;
  sourceReliabilityMean?: number;
  driftScore?: number;
  parserSwitched?: boolean;
}

export interface FlightQuote {
  id: string;
  jobId: string;
  origin: string;
  destinationCity: string;
  destinationCountry: string;
  carrier: string;
  departDate: string;
  returnDate: string;
  durationHours: number;
  priceLocal: number;
  currency: string;
  priceUSD: number;
  source: string;
  timestamp: string;
}

export type RiskLevel = "low" | "medium" | "high";

export interface BundleLegality {
  rxRequired: boolean;
  risk: RiskLevel;
  importNote: string;
  coldChain: boolean;
  localFees: number;
}

export interface Bundle {
  id: string;
  jobId: string;
  city: string;
  country: string;
  pharmacy: string;
  normalized: NormalizedDrug;
  totalTripUSD: number;
  pharmacyPriceUSD: number;
  flightUSD: number;
  localFeesUSD: number;
  usCashPriceUSD: number;
  savingsUSD: number;
  savingsPct: number;
  confidence: number;
  riskLevel: RiskLevel;
  legality: BundleLegality;
  sources: string[];
  timestamp: string;
  priceRows: PriceRow[];
  flightQuotes: FlightQuote[];
  banditScore?: number;
  reliabilityMean?: number;
  driftScore?: number;
  lowConfidence?: boolean;
}

export type FeedbackEventType = "price_honored" | "stock_out" | "price_mismatch";

export interface FeedbackEvent {
  jobId: string;
  bundleId: string;
  event: FeedbackEventType;
  metadata?: Record<string, unknown>;
}
