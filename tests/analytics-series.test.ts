import { describe, expect, it } from "vitest";
import { buildAnalyticsSeries, dayKey } from "../src/lib/analytics-series";

const NOW = new Date("2026-06-15T18:00:00.000Z");

describe("dayKey", () => {
  it("uses the UTC calendar day", () => {
    expect(dayKey("2026-06-15T23:59:00.000Z")).toBe("2026-06-15");
    expect(dayKey("2026-06-16T00:01:00.000Z")).toBe("2026-06-16");
  });
});

describe("buildAnalyticsSeries", () => {
  it("creates one point per day including empty days", () => {
    const series = buildAnalyticsSeries([], 7, NOW);
    expect(series.daily).toHaveLength(7);
    expect(series.daily[0].date).toBe("2026-06-09");
    expect(series.daily[6].date).toBe("2026-06-15");
    expect(series.outcomes).toEqual({ sent: 0, failed: 0, pending: 0, spam: 0 });
  });

  it("buckets submissions into the right day and status", () => {
    const series = buildAnalyticsSeries(
      [
        { createdAt: "2026-06-15T01:00:00.000Z", status: "sent", formId: "f1", formTitle: "Contact" },
        { createdAt: "2026-06-15T12:00:00.000Z", status: "failed", formId: "f1", formTitle: "Contact" },
        { createdAt: "2026-06-14T12:00:00.000Z", status: "spam", formId: "f2", formTitle: "Signup" },
        { createdAt: "2026-06-01T12:00:00.000Z", status: "sent", formId: "f1", formTitle: "Contact" },
      ],
      7,
      NOW
    );
    expect(series.daily[6]).toMatchObject({ date: "2026-06-15", submissions: 2, sent: 1, failed: 1 });
    expect(series.daily[5]).toMatchObject({ date: "2026-06-14", submissions: 1, spam: 1 });
    expect(series.outcomes).toEqual({ sent: 1, failed: 1, pending: 0, spam: 1 });
  });

  it("ranks forms by submission count and caps at five", () => {
    const rows = Array.from({ length: 7 }, (_, index) => ({
      createdAt: "2026-06-15T01:00:00.000Z",
      status: "pending",
      formId: `f${index}`,
      formTitle: `Form ${index}`,
    }));
    const series = buildAnalyticsSeries(rows, 7, NOW);
    expect(series.topForms).toHaveLength(5);
    expect(series.topForms[0].submissions).toBe(1);
    expect(series.outcomes.pending).toBe(7);
  });

  it("treats unknown statuses as pending", () => {
    const series = buildAnalyticsSeries(
      [{ createdAt: "2026-06-15T01:00:00.000Z", status: "weird" }],
      7,
      NOW
    );
    expect(series.outcomes.pending).toBe(1);
  });
});
