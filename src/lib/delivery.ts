/**
 * Delivery estimate from an Indian PIN code. There is no courier serviceability API yet, so this
 * is a zone table: Jaipur, the rest of Rajasthan, remote regions (J&K, Himachal, Ladakh, the
 * North East, the islands) and everywhere else, in calendar days from today. Shown as an
 * ESTIMATE on the product page; replace with the courier's API when one is connected.
 */

export interface DeliveryEstimate {
  pin: string;
  /** "Jaipur", "Rajasthan", "your area"... */
  area: string;
  minDays: number;
  maxDays: number;
  from: Date;
  to: Date;
}

export const PIN_PATTERN = /^[1-9][0-9]{5}$/;

function zone(pin: string): { area: string; min: number; max: number } {
  const two = Number(pin.slice(0, 2));
  if (pin.startsWith("302") || pin.startsWith("303")) return { area: "Jaipur", min: 2, max: 4 };
  if (two >= 30 && two <= 34) return { area: "Rajasthan", min: 3, max: 5 };
  const remote =
    (two >= 17 && two <= 19) || // Himachal, J&K, Ladakh
    (two >= 78 && two <= 79) || // Assam and the North East
    pin.startsWith("744") || // Andaman & Nicobar
    pin.startsWith("6825"); // Lakshadweep
  if (remote) return { area: "your area", min: 7, max: 10 };
  return { area: "your area", min: 4, max: 7 };
}

export function estimateDelivery(pin: string, today = new Date()): DeliveryEstimate | null {
  if (!PIN_PATTERN.test(pin)) return null;
  const { area, min, max } = zone(pin);
  const day = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };
  return { pin, area, minDays: min, maxDays: max, from: day(min), to: day(max) };
}

export function formatDeliveryDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(date);
}

export interface CourierDelivery {
  enabled: boolean;
  pincode: string;
  checked?: boolean;
  serviceable?: boolean;
  cod?: boolean;
  daysAir?: number | null;
  daysSurface?: number | null;
  estimatedDate?: string | null;
  city?: string | null;
  blockOrders?: boolean;
  message?: string;
}

const courierCache = new Map<string, { at: number; value: Promise<CourierDelivery | null> }>();

export function fetchCourierDelivery(pin: string): Promise<CourierDelivery | null> {
  if (!PIN_PATTERN.test(pin)) return Promise.resolve(null);
  const hit = courierCache.get(pin);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.value;
  const value = fetch(`/api/delivery?pincode=${pin}`, { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<CourierDelivery>) : null))
    .then((d) => (d && d.enabled && d.checked !== false ? d : null))
    .catch(() => null);
  courierCache.set(pin, { at: Date.now(), value });
  return value;
}

export function courierEstimate(info: CourierDelivery, fallback: DeliveryEstimate): DeliveryEstimate {
  if (!info.serviceable || !info.estimatedDate) return fallback;
  const from = new Date(`${info.estimatedDate}T00:00:00`);
  if (Number.isNaN(from.getTime())) return fallback;
  const to = new Date(from);
  to.setDate(to.getDate() + 2);
  const days = Math.max(1, Math.round((from.getTime() - Date.now()) / 86_400_000));
  return { ...fallback, minDays: days, maxDays: days + 2, from, to };
}
