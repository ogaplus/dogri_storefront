import { noStoreJson } from "@/lib/chat/rate-limit";
import { dogriGet } from "@/lib/dogri/client";
import type { SizeOptionsData } from "@/lib/sizes";
import {
  BASE_CURRENCY,
  CURRENCY_CODES,
  FALLBACK_RATES,
  applyMarkups,
  currencyForCountry,
  saneRate,
} from "@/lib/currency";

/** Free daily reference rates (no key), tried in order. Each is cached on the server for 12 hours. */
const SOURCES: { url: string; read: (body: unknown) => Record<string, number> | null }[] = [
  {
    url: `https://open.er-api.com/v6/latest/${BASE_CURRENCY}`,
    read: (body) => {
      const b = body as { result?: string; rates?: Record<string, number> } | null;
      return b?.result === "success" && b.rates ? b.rates : null;
    },
  },
  {
    // Backup feed; its currency codes are lowercase.
    url: `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${BASE_CURRENCY.toLowerCase()}.json`,
    read: (body) => {
      const raw = (body as Record<string, Record<string, number> | undefined> | null)?.[BASE_CURRENCY.toLowerCase()];
      if (!raw) return null;
      return Object.fromEntries(Object.entries(raw).map(([code, rate]) => [code.toUpperCase(), rate]));
    },
  },
];

async function loadRates(): Promise<{ rates: Record<string, number>; live: boolean }> {
  for (const source of SOURCES) {
    try {
      const res = await fetch(source.url, { next: { revalidate: 43_200 }, signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const feed = source.read(await res.json());
      if (!feed) continue;
      const rates: Record<string, number> = {};
      for (const code of CURRENCY_CODES) rates[code] = saneRate(code, feed[code]);
      return { rates, live: true };
    } catch {
      // Try the next source.
    }
  }
  return { rates: FALLBACK_RATES, live: false };
}

/** Markup % per currency from Studio (Settings → Currency). Fails soft to "no markup". */
async function loadMarkups(): Promise<Record<string, number>> {
  try {
    const { data } = await dogriGet<SizeOptionsData>("/options", {}, { live: true, revalidate: 120 });
    return data?.currencyMarkups ?? {};
  } catch {
    return {};
  }
}

/**
 * Display-currency data for the price switcher: units of each supported currency per 1 INR, and
 * the currency suggested for this visitor's country (Vercel's geo header; INR when unknown).
 */
export async function GET(request: Request) {
  const [{ rates: dayRates, live }, markups] = await Promise.all([loadRates(), loadMarkups()]);
  // The day's rate plus Studio's markup %; display only, checkout charges INR.
  const rates = applyMarkups(dayRates, markups);
  const country = request.headers.get("x-vercel-ip-country");
  return noStoreJson({ data: { rates, live, suggested: currencyForCountry(country) } });
}
