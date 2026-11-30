import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Pure, server-safe newsletter/digest helpers.
 *
 * An unsubscribe token carries the (lower-cased) email address so a recipient
 * who opens the link without being signed in can still be unsubscribed. The
 * email is signed with the deployment HMAC pepper; verification never looks up
 * an account, so the token cannot be used to probe whether an email exists.
 * Token shape: `<base64url(email)>.<base64url(hmac-sha256)>`.
 */

function hmacPepper(): string {
  const pepper = process.env.FORMO_HMAC_PEPPER?.trim();
  if (!pepper) {
    throw new Error("FORMO_HMAC_PEPPER must be configured for unsubscribe tokens");
  }
  return pepper;
}

function emailDigest(email: string): Buffer {
  return createHmac("sha256", hmacPepper()).update(email.toLowerCase(), "utf8").digest();
}

/** Deterministic, URL-safe unsubscribe token for an email address. */
export function unsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(normalized, "utf8").toString("base64url");
  const signature = emailDigest(normalized).toString("base64url");
  return `${payload}.${signature}`;
}

/** Constant-time equality for two token/signature strings of equal shape. */
export function tokensEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Verifies a token and returns the lower-cased email it was issued for.
 * Returns null for malformed, tampered or wrongly signed tokens; callers must
 * not treat a valid token as proof that the email belongs to an account.
 */
export function verifyUnsubscribeToken(token: string): { email: string } | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  let email: string;
  let provided: Buffer;
  try {
    provided = Buffer.from(signature, "base64url");
    email = Buffer.from(payload, "base64url").toString("utf8").trim().toLowerCase();
  } catch {
    return null;
  }
  // Reject non-canonical base64url encodings and implausible payloads rather
  // than silently normalising attacker-controlled bytes.
  if (Buffer.from(email, "utf8").toString("base64url") !== payload) return null;
  if (email.length < 3 || email.length > 320 || !email.includes("@")) return null;
  if (provided.length !== 32) return null;

  const expected = emailDigest(email);
  if (!tokensEqual(provided.toString("base64url"), expected.toString("base64url"))) {
    return null;
  }
  return { email };
}

/** True when `value` is an IANA timezone the runtime can format. */
export function isValidTimezone(value: string): boolean {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

type DatePart = { type: string; value?: string };

function localParts(now: Date, timezone: string, options: Intl.DateTimeFormatOptions): DatePart[] | null {
  if (!isValidTimezone(timezone)) return null;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: timezone, ...options }).formatToParts(now);
  } catch {
    return null;
  }
}

function partValue(parts: DatePart[], type: string): number {
  return Number(parts.find((part) => part.type === type)?.value);
}

/** Exact local wall-clock hour/minute check (seconds are intentionally ignored). */
export function isDueAtLocal(now: Date, timezone: string, hour = 9, minute = 0): boolean {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return false;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return false;
  const parts = localParts(now, timezone, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (!parts) return false;
  return partValue(parts, "hour") === hour && partValue(parts, "minute") === minute;
}

/**
 * True when the local wall-clock hour matches, regardless of minute.
 *
 * The external scheduler may tick at any cadence, so due detection uses the
 * whole 9 AM hour and relies on the per-day dedupe key to avoid duplicates.
 * This also means an hourly cron reaches every timezone, including :30 offsets.
 */
export function isWithinLocalHour(now: Date, timezone: string, hour = 9): boolean {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return false;
  const parts = localParts(now, timezone, { hour: "2-digit", hourCycle: "h23" });
  if (!parts) return false;
  return partValue(parts, "hour") === hour;
}

/** Calendar date in the given timezone, safe for per-day dedupe keys. */
export function localDateKey(now: Date, timezone: string): string {
  const parts = localParts(now, timezone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (!parts) return "";
  const year = partValue(parts, "year");
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

/** Stable idempotency key for one email kind/entity on one local calendar date. */
export function dedupeKey(
  kind: "newsletter" | "digest" | "schedule",
  id: string,
  localDate: string
): string {
  return `${kind}:${id}:${localDate}`;
}
