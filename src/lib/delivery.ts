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
