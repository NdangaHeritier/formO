import { isValidTimezone } from "./newsletter";

/**
 * Pure wall-clock helpers for recurring newsletter schedules.
 *
 * No database, network or process-global state is used here: given the same
 * instant, timezone and local time, every function returns the same value.
 * All arithmetic goes through UTC so it is safe in any host timezone.
 */

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const MINUTE_MS = 60_000;

function formatParts(instant: Date, timezone: string): ZonedParts | null {
  if (!isValidTimezone(timezone) || !(instant instanceof Date) || Number.isNaN(instant.getTime())) {
    return null;
  }
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const result: ZonedParts = {
      year: value("year"),
      month: value("month"),
      day: value("day"),
      hour: value("hour"),
      minute: value("minute"),
    };
    if (Object.values(result).some((part) => !Number.isFinite(part))) return null;
    // Some ICU builds emit "24" for midnight even with h23; normalise it.
    if (result.hour === 24) result.hour = 0;
    return result;
  } catch {
    return null;
  }
}

/** Calendar and clock components of `instant` in `timezone`, or null if invalid. */
export function zonedParts(instant: Date, timezone: string): ZonedParts | null {
  return formatParts(instant, timezone);
}

/**
 * Offset of `timezone` at `instant`, in minutes east of UTC (negative west).
 * Both wall clocks are re-based with Date.UTC so the difference is the offset,
 * including half-hour zones. Returns 0 when either input cannot be formatted.
 */
export function zonedOffsetMinutes(instant: Date, timezone: string): number {
  const utc = formatParts(instant, "UTC");
  const zoned = formatParts(instant, timezone);
  if (!utc || !zoned) return 0;
  const asUtcMillis = (parts: ZonedParts) =>
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((asUtcMillis(zoned) - asUtcMillis(utc)) / MINUTE_MS);
}

function nextCalendarDate(parts: ZonedParts | Pick<ZonedParts, "year" | "month" | "day">) {
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

/**
 * Find the instant on one local calendar date whose wall clock is exactly
 * hour:minute. A first guess is built from the offset at `reference`, then
 * corrected iteratively because the offset may change between `reference` and
 * the target (a DST transition on that date).
 */
function occurrenceOnDate(
  date: Pick<ZonedParts, "year" | "month" | "day">,
  timezone: string,
  hour: number,
  minute: number,
  reference: Date
): Date | null {
  const targetMinutes = hour * 60 + minute;
  let guess =
    Date.UTC(date.year, date.month - 1, date.day, hour, minute) -
    zonedOffsetMinutes(reference, timezone) * MINUTE_MS;
  const seen = new Set<number>();
  const candidates: number[] = [];

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = formatParts(new Date(guess), timezone);
    if (!local) return null;
    if (local.hour === hour && local.minute === minute) return new Date(guess);
    candidates.push(guess);
    seen.add(guess);
    guess -= (local.hour * 60 + local.minute - targetMinutes) * MINUTE_MS;
    if (seen.has(guess)) break;
  }

  // The requested wall clock does not exist on this date (spring-forward gap).
  // Return the latest candidate so we never schedule inside the skipped hour.
  return new Date(Math.max(...candidates, guess));
}

/**
 * Next instant strictly after `now` whose wall clock in `timezone` is exactly
 * `${hour}:${minute}`. Invalid timezone/hour/minute/instant returns null.
 */
export function nextLocalOccurrence(
  now: Date,
  timezone: string,
  hour: number,
  minute: number
): Date | null {
  if (!isValidTimezone(timezone)) return null;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  const localNow = zonedParts(now, timezone);
  if (!localNow) return null;

  let date = { year: localNow.year, month: localNow.month, day: localNow.day };
  let reference = now;

  // A DST day is 23 or 25 hours long, so simply adding 24h to a candidate can
  // land on the wrong wall clock. Recompute from the new local date instead.
  for (let day = 0; day < 8; day += 1) {
    const candidate = occurrenceOnDate(date, timezone, hour, minute, reference);
    if (!candidate) return null;
    if (candidate.getTime() > now.getTime()) return candidate;

    const local = zonedParts(candidate, timezone);
    if (!local) return null;
    date = nextCalendarDate(local);
    reference = new Date(Date.UTC(date.year, date.month - 1, date.day, hour, minute));
  }
  return null;
}

/** Alias used when a schedule row is first created. */
export function initialNextRunAt(
  now: Date,
  timezone: string,
  hour: number,
  minute: number
): Date | null {
  return nextLocalOccurrence(now, timezone, hour, minute);
}
