/**
 * GSTIN ↔ billing address check (same rule as the Store database trigger
 * store_orders_gstin_check, migration 20261201160000): a GSTIN's state (its first two digits)
 * must be the billing address's state, and the billing PIN code must be in that state.
 */

const GST_STATE: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "25": "Dadra and Nagar Haveli and Daman and Diu", "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra", "28": "Andhra Pradesh", "29": "Karnataka", "30": "Goa", "31": "Lakshadweep",
  "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands",
  "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

const UP = ["Uttar Pradesh"];
const RJ = ["Rajasthan"];
const MH = ["Maharashtra"];
const MP = ["Madhya Pradesh"];
const KA = ["Karnataka"];
const TN = ["Tamil Nadu"];
const WB = ["West Bengal"];
const OD = ["Odisha"];
const BR = ["Bihar", "Jharkhand"];
const AP = ["Andhra Pradesh", "Telangana"];

/** States a PIN code can be in, by its first two digits (border circles list each state). */
const PIN_STATES: Record<string, string[]> = {
  "11": ["Delhi"], "12": ["Haryana"], "13": ["Haryana"], "14": ["Punjab"], "15": ["Punjab"],
  "16": ["Punjab", "Chandigarh", "Haryana"], "17": ["Himachal Pradesh"],
  "18": ["Jammu and Kashmir"], "19": ["Jammu and Kashmir", "Ladakh"],
  "20": UP, "21": UP, "22": UP, "23": UP, "24": ["Uttar Pradesh", "Uttarakhand"], "25": UP,
  "26": ["Uttar Pradesh", "Uttarakhand"], "27": UP, "28": UP,
  "30": RJ, "31": RJ, "32": RJ, "33": RJ, "34": RJ,
  "36": ["Gujarat"], "37": ["Gujarat"], "38": ["Gujarat"],
  "39": ["Gujarat", "Dadra and Nagar Haveli and Daman and Diu"],
  "40": ["Maharashtra", "Goa"], "41": MH, "42": MH, "43": MH, "44": MH,
  "45": MP, "46": MP, "47": MP, "48": MP, "49": ["Chhattisgarh"],
  "50": ["Telangana", "Andhra Pradesh"], "51": AP, "52": AP,
  "53": ["Andhra Pradesh", "Telangana", "Puducherry"],
  "56": KA, "57": KA, "58": KA, "59": KA,
  "60": ["Tamil Nadu", "Puducherry"], "61": TN, "62": TN, "63": TN, "64": TN,
  "67": ["Kerala", "Puducherry"], "68": ["Kerala", "Lakshadweep"], "69": ["Kerala"],
  "70": WB, "71": WB, "72": WB, "73": ["West Bengal", "Sikkim"],
  "74": ["West Bengal", "Andaman and Nicobar Islands"],
  "75": OD, "76": OD, "77": OD, "78": ["Assam"],
  "79": ["Arunachal Pradesh", "Nagaland", "Manipur", "Mizoram", "Tripura", "Meghalaya", "Assam"],
  "80": BR, "81": BR, "82": BR, "83": BR, "84": BR, "85": BR,
};

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function isValidGstin(value: string): boolean {
  const g = value.replace(/\s+/g, "").toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
  const code = g.slice(0, 2);
  if (!GST_STATE[code] && code !== "97" && code !== "99") return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = GSTIN_CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36] === g[14];
}

export function gstinState(gstin: string): string | null {
  const g = gstin.replace(/\s+/g, "").toUpperCase();
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g) ? (GST_STATE[g.slice(0, 2)] ?? null) : null;
}

/** null when the GSTIN fits the billing address; else the message to show under the GSTIN field. */
export function gstinAddressError(
  gstin: string,
  billing: { state?: string; pincode?: string; country?: string } | null | undefined
): string | null {
  if (!gstin || !billing) return null;
  if (billing.country && billing.country !== "IN") {
    return "A GSTIN can only be used with a billing address in India.";
  }
  const gstState = gstinState(gstin);
  if (!gstState) return null;
  const state = (billing.state ?? "").trim();
  if (state && state.toLowerCase() !== gstState.toLowerCase()) {
    return `This GSTIN is registered in ${gstState}, but the billing address is in ${state}. The GSTIN, state and PIN code must match.`;
  }
  const pin = (billing.pincode ?? "").replace(/\D/g, "");
  const pinStates = PIN_STATES[pin.slice(0, 2)];
  if (pin.length === 6 && pinStates && !pinStates.includes(gstState)) {
    return `PIN code ${pin} is not in ${gstState}. The GSTIN, state and PIN code must match.`;
  }
  return null;
}
