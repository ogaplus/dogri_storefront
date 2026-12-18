/**
 * Customer care office hours: Monday to Saturday, 09:00 to 18:00 India Standard Time.
 *
 * Pure and dependency-free so the browser, the server and a plain Node test can all import it.
 * Everything is worked out in Asia/Kolkata with Intl, never in the visitor's own time zone.
 * Public holidays are not modelled.
 *
 * Keep this file to erasable TypeScript only (no enums, no parameter properties): the unit test
 * in support-hours.test.mjs loads it directly with Node.
 */

export const SUPPORT_TIME_ZONE = "Asia/Kolkata";
export const SUPPORT_OPEN_HOUR = 9;
export const SUPPORT_CLOSE_HOUR = 18;
/** 0 = Sunday ... 6 = Saturday. */
export const SUPPORT_OPEN_DAYS: readonly number[] = [1, 2, 3, 4, 5, 6];
/** Shown wherever the hours are written out. */
export const SUPPORT_HOURS_TEXT = "Monday–Saturday, 9am–6pm IST";

export interface SupportStatus {
  /** True when customer care can pick up right now. */
  open: boolean;
  /** The instant this status was worked out for (ISO). */
  now: string;
  /** Today's closing time (ISO) while open, otherwise null. */
  closesAt: string | null;
  /** The next opening time (ISO) while closed, otherwise null. */
  opensAt: string | null;
  /** Short badge text for the chat header. */
  pill: string;
  /** "6pm" while open, otherwise null. */
  closesLabel: string | null;
  /** "Mon 9am" while closed, otherwise null. */
  opensLabel: string | null;
  /** "Monday 24 November, 9am IST" while closed, otherwise null. */
  opensLabelLong: string | null;
}

interface WallClock {
  year: number;
  month: number; // 1-12
  day: number;
  weekday: number; // 0 = Sunday
  hour: number;
  minute: number;
  second: number;
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SUPPORT_TIME_ZONE,
  hourCycle: "h23",
  weekday: "short",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** The wall clock in India at the given instant. */
export function getIndiaWallClock(date: Date): WallClock {
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAY_INDEX[parts.weekday] ?? 0,
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Milliseconds India is ahead of UTC at the given instant (19,800,000 all year: IST has no DST). */
function indiaOffsetMs(date: Date): number {
  const wall = getIndiaWallClock(date);
  const wallAsUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const whole = Math.floor(date.getTime() / 1000) * 1000;
  return wallAsUtc - whole;
}

/** The instant at which the clock in India reads the given date and time. */
function indiaInstant(year: number, month: number, day: number, hour: number, offsetMs: number): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, 0, 0) - offsetMs);
}

export function isSupportDay(weekday: number): boolean {
  return SUPPORT_OPEN_DAYS.includes(weekday);
}

/** 9 -> "9am", 18 -> "6pm". */
export function formatHour(hour: number): string {
  const suffix = hour >= 12 ? "pm" : "am";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}${suffix}`;
}

/**
 * Whether customer care is open at `now`, and when it next opens or closes.
 * Pass any Date; the default is the current time.
 */
export function getSupportStatus(now: Date = new Date()): SupportStatus {
  const wall = getIndiaWallClock(now);
  const offset = indiaOffsetMs(now);
  const minutes = wall.hour * 60 + wall.minute;
  const open =
    isSupportDay(wall.weekday) &&
    minutes >= SUPPORT_OPEN_HOUR * 60 &&
    minutes < SUPPORT_CLOSE_HOUR * 60;

  if (open) {
    const closesAt = indiaInstant(wall.year, wall.month, wall.day, SUPPORT_CLOSE_HOUR, offset);
    const closesLabel = formatHour(SUPPORT_CLOSE_HOUR);
    return {
      open: true,
      now: now.toISOString(),
      closesAt: closesAt.toISOString(),
      opensAt: null,
      pill: `Customer care: open now · till ${closesLabel}`,
      closesLabel,
      opensLabel: null,
      opensLabelLong: null,
    };
  }

  // Closed: the next opening is today (before opening time on a working day) or a later day.
  for (let ahead = 0; ahead <= 7; ahead += 1) {
    // Date.UTC rolls the day and month over for us, so only the weekday needs tracking.
    const day = new Date(Date.UTC(wall.year, wall.month - 1, wall.day + ahead));
    const weekday = (wall.weekday + ahead) % 7;
    if (!isSupportDay(weekday)) continue;
    const opensAt = indiaInstant(
      day.getUTCFullYear(),
      day.getUTCMonth() + 1,
      day.getUTCDate(),
      SUPPORT_OPEN_HOUR,
      offset
    );
    if (opensAt.getTime() <= now.getTime()) continue;
    const hour = formatHour(SUPPORT_OPEN_HOUR);
    const opensLabel = `${WEEKDAY_SHORT[weekday]} ${hour}`;
    return {
      open: false,
      now: now.toISOString(),
      closesAt: null,
      opensAt: opensAt.toISOString(),
      pill: `Offline · opens ${opensLabel}`,
      closesLabel: null,
      opensLabel,
      opensLabelLong: `${WEEKDAY_LONG[weekday]} ${day.getUTCDate()} ${MONTH_LONG[day.getUTCMonth()]}, ${hour} IST`,
    };
  }

  // Unreachable while at least one weekday is configured.
  return {
    open: false,
    now: now.toISOString(),
    closesAt: null,
    opensAt: null,
    pill: "Offline",
    closesLabel: null,
    opensLabel: null,
    opensLabelLong: null,
  };
}
