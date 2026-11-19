import { noStoreJson } from "@/lib/chat/rate-limit";
import { BASE_CURRENCY, CURRENCY_CODES, FALLBACK_RATES, currencyForCountry } from "@/lib/currency";

/** Free daily reference rates (no key). Cached on the server for 12 hours. */
const RATES_URL = `https://open.er-api.com/v6/latest/${BASE_CURRENCY}`;

async function loadRates(): Promise<{ rates: Record<string, number>; live: boolean }> {
  try {
    const res = await fetch(RATES_URL, { next: { revalidate: 43_200 } });
    if (!res.ok) throw new Error(String(res.status));
    const body = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (body.result !== "success" || !body.rates) throw new Error("bad payload");
    const rates: Record<string, number> = {};
    for (const code of CURRENCY_CODES) {
      const rate = body.rates[code];
      rates[code] = typeof rate === "number" && rate > 0 ? rate : FALLBACK_RATES[code];
    }
    return { rates, live: true };
  } catch {
    return { rates: FALLBACK_RATES, live: false };
  }
}

/**
 * Display-currency data for the price switcher: units of each supported currency per 1 INR, and
 * the currency suggested for this visitor's country (Vercel's geo header; INR when unknown).
 */
export async function GET(request: Request) {
  const { rates, live } = await loadRates();
  const country = request.headers.get("x-vercel-ip-country");
  return noStoreJson({ data: { rates, live, suggested: currencyForCountry(country) } });
}
