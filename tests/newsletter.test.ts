import { describe, expect, it } from "vitest";
import {
  dedupeKey,
  isDueAtLocal,
  isWithinLocalHour,
  isValidTimezone,
  localDateKey,
  tokensEqual,
  unsubscribeToken,
  verifyUnsubscribeToken,
} from "../src/lib/newsletter";

// newsletter.ts only uses node:crypto and Intl; the pepper must be set before
// a token can be produced. No database or server module is involved.
process.env.FORMO_HMAC_PEPPER ??= "unittests-hmac-pepper-at-least-32-chars";

describe("newsletter helpers", () => {
  it("unsubscribe tokens are deterministic over lower-cased emails", () => {
    const token = unsubscribeToken("User@Example.com");
    expect(token).toBe(unsubscribeToken("user@example.com"));
    expect(token).toBe(unsubscribeToken(" USER@example.com "));
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(verifyUnsubscribeToken(token)?.email).toBe("user@example.com");
  });

  it("different emails and tampered tokens do not verify", () => {
    const token = unsubscribeToken("user@example.com");
    expect(token).not.toBe(unsubscribeToken("other@example.com"));
    expect(verifyUnsubscribeToken(unsubscribeToken("other@example.com"))?.email).toBe(
      "other@example.com"
    );
    expect(verifyUnsubscribeToken(`${token.slice(0, -1)}X`)).toBeNull();
    expect(verifyUnsubscribeToken(token.replace(".", "-"))).toBeNull();
    expect(verifyUnsubscribeToken("not-a-token")).toBeNull();
    expect(verifyUnsubscribeToken("")).toBeNull();
  });

  it("token comparison is timing-safe and shape-sensitive", () => {
    const token = unsubscribeToken("user@example.com");
    expect(tokensEqual(token, unsubscribeToken("user@example.com"))).toBe(true);
    expect(tokensEqual(token, unsubscribeToken("other@example.com"))).toBe(false);
    expect(tokensEqual(token, token.slice(0, 4))).toBe(false);
  });

  it("timezone validation accepts IANA names and rejects nonsense", () => {
    expect(isValidTimezone("UTC")).toBe(true);
    expect(isValidTimezone("Africa/Johannesburg")).toBe(true);
    expect(isValidTimezone("America/New_York")).toBe(true);
    expect(isValidTimezone("Not/AZone")).toBe(false);
    expect(isValidTimezone("")).toBe(false);
  });

  it("isDueAtLocal matches the exact local hour and minute", () => {
    expect(isDueAtLocal(new Date("2026-06-15T09:00:00.000Z"), "UTC")).toBe(true);
    expect(isDueAtLocal(new Date("2026-06-15T09:01:00.000Z"), "UTC")).toBe(false);
    expect(isDueAtLocal(new Date("2026-06-15T09:00:45.000Z"), "UTC")).toBe(true);
    expect(isDueAtLocal(new Date("2026-06-15T09:30:00.000Z"), "UTC", 9, 30)).toBe(true);

    // SAST is UTC+2 all year: 07:00Z is 09:00 in Johannesburg but 07:00 in UTC.
    const johannesburgMorning = new Date("2026-06-15T07:00:00.000Z");
    expect(isDueAtLocal(johannesburgMorning, "Africa/Johannesburg")).toBe(true);
    expect(isDueAtLocal(johannesburgMorning, "UTC")).toBe(false);
    expect(isDueAtLocal(new Date("2026-06-15T09:00:00.000Z"), "Africa/Johannesburg")).toBe(false);
    expect(isDueAtLocal(new Date("2026-06-15T07:30:00.000Z"), "Africa/Johannesburg", 9, 30)).toBe(true);

    expect(isDueAtLocal(new Date("2026-06-15T09:00:00.000Z"), "Not/AZone")).toBe(false);
  });

  it("isWithinLocalHour covers the whole hour so any cron cadence catches it", () => {
    const withinHour = new Date("2026-06-15T09:47:00.000Z");
    expect(isWithinLocalHour(withinHour, "UTC")).toBe(true);
    expect(isWithinLocalHour(withinHour, "UTC", 10)).toBe(false);
    // Africa/Johannesburg is UTC+2: 07:xxZ is 09:xx local.
    expect(isWithinLocalHour(new Date("2026-06-15T07:47:00.000Z"), "Africa/Johannesburg")).toBe(true);
    // Asia/Kolkata is UTC+5:30: 03:xxZ is 09:xx local.
    expect(isWithinLocalHour(new Date("2026-06-15T03:47:00.000Z"), "Asia/Kolkata")).toBe(true);
    expect(isWithinLocalHour(withinHour, "Not/AZone")).toBe(false);
    expect(isWithinLocalHour(new Date("2026-06-15T09:00:00.000Z"), "UTC", 24)).toBe(false);
  });

  it("localDateKey follows the timezone across a UTC day boundary", () => {
    const boundary = new Date("2026-01-01T22:30:00.000Z");
    expect(localDateKey(boundary, "UTC")).toBe("2026-01-01");
    expect(localDateKey(boundary, "Africa/Johannesburg")).toBe("2026-01-02");
    expect(localDateKey(new Date("2026-01-01T00:30:00.000Z"), "UTC")).toBe("2026-01-01");
    expect(localDateKey(boundary, "Not/AZone")).toBe("");
  });

  it("dedupe keys separate kinds, entities and local dates", () => {
    expect(dedupeKey("newsletter", "u1", "2026-01-01")).toBe("newsletter:u1:2026-01-01");
    expect(dedupeKey("digest", "u1", "2026-01-01")).toBe("digest:u1:2026-01-01");
    expect(dedupeKey("newsletter", "u2", "2026-01-01")).toBe("newsletter:u2:2026-01-01");
    expect(dedupeKey("schedule", "u1", "2026-01-02")).toBe("schedule:u1:2026-01-02");
  });
});
