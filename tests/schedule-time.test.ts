import { describe, expect, it } from "vitest";
import {
  initialNextRunAt,
  nextLocalOccurrence,
  zonedOffsetMinutes,
  zonedParts,
} from "../src/lib/schedule-time";

/** The computed instant must always format back to the requested wall clock. */
function expectLocalClock(
  instant: Date,
  timezone: string,
  hour: number,
  minute: number
): void {
  const parts = zonedParts(instant, timezone);
  expect(parts).not.toBeNull();
  expect(parts?.hour).toBe(hour);
  expect(parts?.minute).toBe(minute);
}

describe("zonedParts and zonedOffsetMinutes", () => {
  it("reads wall-clock components in the requested timezone", () => {
    expect(zonedParts(new Date("2026-06-15T09:00:00.000Z"), "UTC")).toEqual({
      year: 2026,
      month: 6,
      day: 15,
      hour: 9,
      minute: 0,
    });
    // UTC+5:30: 03:30Z is 09:00 local, 04:00Z is 09:30 local.
    expect(zonedParts(new Date("2026-06-15T03:30:00.000Z"), "Asia/Kolkata")).toEqual({
      year: 2026,
      month: 6,
      day: 15,
      hour: 9,
      minute: 0,
    });
    expect(zonedParts(new Date("2026-06-15T04:00:00.000Z"), "Asia/Kolkata")).toEqual({
      year: 2026,
      month: 6,
      day: 15,
      hour: 9,
      minute: 30,
    });
  });

  it("returns UTC offsets in minutes, including half-hour zones and DST", () => {
    expect(zonedOffsetMinutes(new Date("2026-06-15T09:00:00.000Z"), "UTC")).toBe(0);
    expect(zonedOffsetMinutes(new Date("2026-06-15T07:00:00.000Z"), "Africa/Johannesburg")).toBe(
      120
    );
    expect(zonedOffsetMinutes(new Date("2026-06-15T03:30:00.000Z"), "Asia/Kolkata")).toBe(330);
    // New York is EST (UTC-5) before the March 2026 transition and EDT (UTC-4) after it.
    expect(zonedOffsetMinutes(new Date("2026-03-07T12:00:00.000Z"), "America/New_York")).toBe(-300);
    expect(zonedOffsetMinutes(new Date("2026-03-08T12:00:00.000Z"), "America/New_York")).toBe(-240);
  });

  it("returns null/zero for invalid timezones or instants", () => {
    expect(zonedParts(new Date("2026-06-15T09:00:00.000Z"), "Not/AZone")).toBeNull();
    expect(zonedParts(new Date("not-a-date"), "UTC")).toBeNull();
    expect(zonedOffsetMinutes(new Date("2026-06-15T09:00:00.000Z"), "Not/AZone")).toBe(0);
  });
});

describe("nextLocalOccurrence", () => {
  it("handles UTC and never returns the current minute again", () => {
    const soon = nextLocalOccurrence(new Date("2026-06-15T09:00:00.000Z"), "UTC", 10, 0);
    expect(soon?.toISOString()).toBe("2026-06-15T10:00:00.000Z");
    expectLocalClock(soon!, "UTC", 10, 0);

    const tomorrow = nextLocalOccurrence(new Date("2026-06-15T09:45:00.000Z"), "UTC", 9, 30);
    expect(tomorrow?.toISOString()).toBe("2026-06-16T09:30:00.000Z");
    expectLocalClock(tomorrow!, "UTC", 9, 30);

    const exact = nextLocalOccurrence(new Date("2026-06-15T09:30:00.000Z"), "UTC", 9, 30);
    expect(exact?.toISOString()).toBe("2026-06-16T09:30:00.000Z");
    expect(exact!.getTime()).toBeGreaterThan(new Date("2026-06-15T09:30:00.000Z").getTime());
  });

  it("handles Africa/Johannesburg (UTC+2)", () => {
    const now = new Date("2026-06-15T07:29:00.000Z");
    const result = nextLocalOccurrence(now, "Africa/Johannesburg", 9, 30);
    expect(result?.toISOString()).toBe("2026-06-15T07:30:00.000Z");
    expectLocalClock(result!, "Africa/Johannesburg", 9, 30);

    const later = nextLocalOccurrence(new Date("2026-06-15T07:30:00.000Z"), "Africa/Johannesburg", 9, 0);
    expect(later?.toISOString()).toBe("2026-06-16T07:00:00.000Z");
    expectLocalClock(later!, "Africa/Johannesburg", 9, 0);
  });

  it("handles Asia/Kolkata (UTC+5:30)", () => {
    // 09:30 local is 04:00Z, so 03:29Z is one minute before it.
    const result = nextLocalOccurrence(new Date("2026-06-15T03:29:00.000Z"), "Asia/Kolkata", 9, 30);
    expect(result?.toISOString()).toBe("2026-06-15T04:00:00.000Z");
    expectLocalClock(result!, "Asia/Kolkata", 9, 30);

    // 03:30Z is exactly 09:00 local, so the next 09:00 is the following day.
    const later = nextLocalOccurrence(new Date("2026-06-15T03:30:00.000Z"), "Asia/Kolkata", 9, 0);
    expect(later?.toISOString()).toBe("2026-06-16T03:30:00.000Z");
    expectLocalClock(later!, "Asia/Kolkata", 9, 0);
  });

  it("crosses the March 2026 DST boundary in America/New_York", () => {
    // 09:00 on March 7 is EST (14:00Z); the next day it is EDT (13:00Z),
    // a 23-hour gap that must not be treated as a plain 24-hour UTC step.
    const beforeChange = nextLocalOccurrence(
      new Date("2026-03-07T15:00:00.000Z"),
      "America/New_York",
      9,
      0
    );
    expect(beforeChange?.toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expectLocalClock(beforeChange!, "America/New_York", 9, 0);

    // The offset at "now" is still EST while the target instant is already EDT.
    const duringChange = nextLocalOccurrence(
      new Date("2026-03-08T06:00:00.000Z"),
      "America/New_York",
      9,
      0
    );
    expect(duringChange?.toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expectLocalClock(duringChange!, "America/New_York", 9, 0);

    const afterChange = nextLocalOccurrence(
      new Date("2026-03-08T14:30:00.000Z"),
      "America/New_York",
      9,
      0
    );
    expect(afterChange?.toISOString()).toBe("2026-03-09T13:00:00.000Z");
    expectLocalClock(afterChange!, "America/New_York", 9, 0);
  });

  it("returns null for invalid timezone, hour, minute or instant", () => {
    const now = new Date("2026-06-15T09:00:00.000Z");
    expect(nextLocalOccurrence(now, "Not/AZone", 9, 0)).toBeNull();
    expect(nextLocalOccurrence(now, "", 9, 0)).toBeNull();
    expect(nextLocalOccurrence(now, "UTC", 24, 0)).toBeNull();
    expect(nextLocalOccurrence(now, "UTC", -1, 0)).toBeNull();
    expect(nextLocalOccurrence(now, "UTC", 9, 60)).toBeNull();
    expect(nextLocalOccurrence(now, "UTC", 1.5, 0)).toBeNull();
    expect(nextLocalOccurrence(new Date("invalid"), "UTC", 9, 0)).toBeNull();
  });

  it("initialNextRunAt delegates to nextLocalOccurrence", () => {
    const now = new Date("2026-06-15T09:00:00.000Z");
    expect(initialNextRunAt(now, "Asia/Kolkata", 9, 30)).toEqual(
      nextLocalOccurrence(now, "Asia/Kolkata", 9, 30)
    );
  });
});
