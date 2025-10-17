export type Corridor = "TR" | "US" | "MX" | "PT" | "FR" | "BR";

interface CorridorConfig {
  city: string;
  currency: "TRY" | "USD" | "MXN" | "EUR" | "BRL";
  countryName: string;
  phrase: string;
  altPhrase: string;
  extra?: string;
}

export const CORRIDORS: Record<Corridor, CorridorConfig> = {
  TR: {
    city: "Istanbul",
    currency: "TRY",
    countryName: "turkey",
    phrase: "price in turkey",
    altPhrase: "fiyat türkiye",
    extra: "istanbul eczane tl fiyat",
  },
  US: {
    city: "Online",
    currency: "USD",
    countryName: "united states",
    phrase: "price in united states",
    altPhrase: "cash price usa",
    extra: "pharmacy cash price 2025",
  },
  MX: {
    city: "Mexico City",
    currency: "MXN",
    countryName: "mexico",
    phrase: "price in mexico",
    altPhrase: "precio en méxico",
    extra: "costo ciudad de méxico farmacia mxn",
  },
  PT: {
    city: "Lisbon",
    currency: "EUR",
    countryName: "portugal",
    phrase: "price in portugal",
    altPhrase: "preço em portugal",
  },
  FR: {
    city: "Paris",
    currency: "EUR",
    countryName: "france",
    phrase: "price in france",
    altPhrase: "prix en france",
    extra: "paris pharmacie prix euro",
  },
  BR: {
    city: "São Paulo",
    currency: "BRL",
    countryName: "brazil",
    phrase: "price in brazil",
    altPhrase: "preço no brasil",
  },
};

export function isCorridor(code: string): code is Corridor {
  return Object.prototype.hasOwnProperty.call(CORRIDORS, code);
}
