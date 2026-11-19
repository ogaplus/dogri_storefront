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
 * Units of each currency per 1 INR, used only when the live rates can't be fetched. Rough
 * late-2026 values; the live feed replaces them within the first request.
 */
export const FALLBACK_RATES: Record<string, number> = {
  INR: 1, USD: 0.0113, EUR: 0.0098, GBP: 0.0086, CAD: 0.0158, AUD: 0.0174, SGD: 0.0147, AED: 0.0415,
  SAR: 0.0424, QAR: 0.0411, KWD: 0.00347, OMR: 0.00435, BHD: 0.00426, NZD: 0.0193, CHF: 0.0091,
  SEK: 0.107, NOK: 0.115, DKK: 0.073, JPY: 1.72, CNY: 0.081, HKD: 0.088, MYR: 0.049, THB: 0.37,
  ZAR: 0.2, NPR: 1.6, BDT: 1.37, LKR: 3.35, MUR: 0.52,
};

/** Formats an INR amount in the chosen currency. INR keeps whole rupees; others show cents. */
export function formatMoney(amountInr: number, currency: string, rates: Record<string, number>): string {
  const rate = currency === BASE_CURRENCY ? 1 : rates[currency];
  if (!rate) return formatMoney(amountInr, BASE_CURRENCY, rates);
  const value = amountInr * rate;
  if (currency === BASE_CURRENCY) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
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
