import { readFileSync } from "fs";
import { join } from "path";
import { FlightQuote } from "../types";
import { initSentryBreadcrumb } from "./sentry";

const USE_LIVE_FLIGHTS = process.env.USE_LIVE_FLIGHTS === "true";

interface SeedQuote {
  destinationCity: string;
  destinationCountry: string;
  carrier: string;
  departDate: string;
  returnDate: string;
  durationHours: number;
  priceLocal: number;
  currency: string;
  source: string;
}

let seedCache: Record<string, SeedQuote[]> | null = null;

function loadSeedFlights(): Record<string, SeedQuote[]> {
  if (seedCache) return seedCache;
  const file = join(process.cwd(), "src/data/seeds/flights.json");
  const raw = readFileSync(file, "utf-8");
  seedCache = JSON.parse(raw) as Record<string, SeedQuote[]>;
  return seedCache;
}

export async function getFlightQuotes(airport: string, cities: { city: string; country: string }[]): Promise<FlightQuote[]> {
  if (USE_LIVE_FLIGHTS) {
    initSentryBreadcrumb("flights", "USE_LIVE_FLIGHTS enabled but no provider wired", { airport });
  }

  const seeds = loadSeedFlights();
  const airportKey = airport.toUpperCase();
  const available = seeds[airportKey] ?? [];
  const now = new Date().toISOString();

  const quotes: FlightQuote[] = [];
  for (const city of cities) {
    const match = available.find(
      (entry) =>
        entry.destinationCity.toLowerCase() === city.city.toLowerCase() &&
        entry.destinationCountry.toLowerCase() === city.country.toLowerCase()
    );
    if (!match) {
      initSentryBreadcrumb("flights", "Missing seed quote", {
        airport: airportKey,
        city: city.city,
        country: city.country,
      });
      continue;
    }

    quotes.push({
      id: `${airportKey}-${match.destinationCity}-${match.departDate}`,
      jobId: "",
      origin: airportKey,
      destinationCity: match.destinationCity,
      destinationCountry: match.destinationCountry,
      carrier: match.carrier,
      departDate: match.departDate,
      returnDate: match.returnDate,
      durationHours: match.durationHours,
      priceLocal: match.priceLocal,
      currency: match.currency,
      priceUSD: match.priceLocal,
      source: match.source,
      timestamp: now,
    });
  }

  return quotes;
}
