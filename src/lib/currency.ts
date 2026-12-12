/**
 * Display currencies. The store prices everything in INR and checkout charges INR; these only
 * change how prices are SHOWN (converted at the day's rate) so shoppers abroad can read them.
 * `country` is the ISO 3166 code used for the flag image and for the visitor's default currency.
 */
export interface Currency {
  code: string;
  name: string;
  country: string;
}

export const BASE_CURRENCY = "INR";

export const CURRENCIES: readonly Currency[] = [
  { code: "INR", name: "Indian Rupee", country: "in" },
  { code: "USD", name: "US Dollar", country: "us" },
  { code: "EUR", name: "Euro", country: "eu" },
  { code: "GBP", name: "British Pound", country: "gb" },
  { code: "CAD", name: "Canadian Dollar", country: "ca" },
  { code: "AUD", name: "Australian Dollar", country: "au" },
  { code: "SGD", name: "Singapore Dollar", country: "sg" },
  { code: "AED", name: "UAE Dirham", country: "ae" },
  { code: "SAR", name: "Saudi Riyal", country: "sa" },
  { code: "QAR", name: "Qatari Riyal", country: "qa" },
  { code: "KWD", name: "Kuwaiti Dinar", country: "kw" },
  { code: "OMR", name: "Omani Rial", country: "om" },
  { code: "BHD", name: "Bahraini Dinar", country: "bh" },
  { code: "NZD", name: "New Zealand Dollar", country: "nz" },
  { code: "CHF", name: "Swiss Franc", country: "ch" },
  { code: "SEK", name: "Swedish Krona", country: "se" },
  { code: "NOK", name: "Norwegian Krone", country: "no" },
  { code: "DKK", name: "Danish Krone", country: "dk" },
  { code: "JPY", name: "Japanese Yen", country: "jp" },
  { code: "CNY", name: "Chinese Yuan", country: "cn" },
  { code: "HKD", name: "Hong Kong Dollar", country: "hk" },
  { code: "MYR", name: "Malaysian Ringgit", country: "my" },
  { code: "THB", name: "Thai Baht", country: "th" },
  { code: "ZAR", name: "South African Rand", country: "za" },
  { code: "NPR", name: "Nepalese Rupee", country: "np" },
  { code: "BDT", name: "Bangladeshi Taka", country: "bd" },
  { code: "LKR", name: "Sri Lankan Rupee", country: "lk" },
  { code: "MUR", name: "Mauritian Rupee", country: "mu" },
];

export const CURRENCY_CODES = new Set(CURRENCIES.map((c) => c.code));

/** Euro-area countries, for picking a visitor's default currency from their country. */
const EURO_COUNTRIES = new Set([
  "at", "be", "cy", "de", "ee", "es", "fi", "fr", "gr", "hr", "ie", "it", "lt", "lu", "lv", "mt", "nl", "pt", "si", "sk",
]);

/** The display currency for a visitor's country (from the edge's geo header); INR when unknown. */
export function currencyForCountry(country: string | null | undefined): string {
  const code = (country ?? "").toLowerCase();
  if (!code) return BASE_CURRENCY;
  if (EURO_COUNTRIES.has(code)) return "EUR";
  return CURRENCIES.find((c) => c.country === code)?.code ?? (code === "in" ? "INR" : "USD");
}

export function flagUrl(country: string): string {
  return `https://flagcdn.com/w40/${country}.png`;
}

/**
 * Units of each currency per 1 INR, used only when no live feed can be reached. Last updated
 * from open.er-api.com on 24 Nov 2026. Refresh these every few months.
 */
export const FALLBACK_RATES: Record<string, number> = {
  INR: 1, USD: 0.01075, EUR: 0.009855, GBP: 0.008244, CAD: 0.01545, AUD: 0.01623, SGD: 0.0139,
  AED: 0.03949, SAR: 0.04032, QAR: 0.03914, KWD: 0.003348, OMR: 0.004135, BHD: 0.004043,
  NZD: 0.01974, CHF: 0.009052, SEK: 0.1105, NOK: 0.1058, DKK: 0.07348, JPY: 1.712, CNY: 0.072,
  HKD: 0.0844, MYR: 0.04437, THB: 0.3659, ZAR: 0.1881, NPR: 1.6, BDT: 1.338, LKR: 3.582,
  MUR: 0.5086,
};

/**
 * A feed rate is trusted only within this factor of the fallback (0.5x to 2x). Protects the
 * shop from a broken feed showing prices 100x off; real currency moves are far smaller.
 */
const MAX_DRIFT = 2;

/** Keeps a feed rate only when it is a sane number close to the fallback; else the fallback. */
export function saneRate(code: string, rate: unknown): number {
  const fallback = FALLBACK_RATES[code];
  if (code === BASE_CURRENCY) return 1;
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return fallback;
  return rate > fallback * MAX_DRIFT || rate < fallback / MAX_DRIFT ? fallback : rate;
}

/** Highest markup the site accepts, whatever the Store sends (matches Studio's 0–20%). */
const MAX_MARKUP_PCT = 20;

/**
 * Adds Studio's markup % (Settings → Currency) to the day's rates, so converted prices read a
 * little higher, close to what the shopper's bank charges after its conversion fee. Display only:
 * checkout still charges INR. INR, unknown codes and out-of-range values are left unchanged.
 */
export function applyMarkups(
  rates: Record<string, number>,
  markups: Record<string, unknown> | null | undefined
): Record<string, number> {
  if (!markups) return rates;
  const out: Record<string, number> = { ...rates };
  for (const [code, value] of Object.entries(markups)) {
    const pct = Number(value);
    if (code === BASE_CURRENCY || !(code in out)) continue;
    if (!Number.isFinite(pct) || pct <= 0 || pct > MAX_MARKUP_PCT) continue;
    out[code] = out[code] * (1 + pct / 100);
  }
  return out;
}

/** Formats an INR amount in the chosen currency. INR keeps whole rupees; others show cents. */
export function formatMoney(amountInr: number, currency: string, rates: Record<string, number>): string {
  const rate = currency === BASE_CURRENCY ? 1 : rates[currency];
  if (!rate) return formatMoney(amountInr, BASE_CURRENCY, rates);
  const value = amountInr * rate;
  if (currency === BASE_CURRENCY) {
    // Rupee prices read in the Indian "/-" style: ₹1,758/-
    return `${new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value)}/-`;
  }
  // Large-unit currencies (yen, rupees, baht...) read better without decimals.
  const whole = value >= 1000 || ["JPY", "NPR", "LKR", "BDT", "MUR", "THB"].includes(currency);
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value);
}
