import { describe, expect, it } from "vitest";
import {
  describeUserAgent,
  isNewLogin,
  shouldSendWelcomeOnVerification,
  type SessionIdentity,
} from "../src/lib/auth-email-policy";

describe("isNewLogin", () => {
  it("does not alert on the user's very first session", () => {
    expect(isNewLogin({ ipAddress: "1.2.3.4", userAgent: "Chrome" }, [])).toBe(false);
  });

  it("does not alert on a repeat login from the same device and IP", () => {
    const current: SessionIdentity = { ipAddress: "1.2.3.4", userAgent: "Chrome" };
    expect(isNewLogin(current, [current])).toBe(false);
    expect(
      isNewLogin(current, [
        { ipAddress: "9.9.9.9", userAgent: "Firefox" },
        { ipAddress: " 1.2.3.4 ", userAgent: " Chrome " },
      ])
    ).toBe(false);
  });

  it("alerts when either the IP or the user-agent changes", () => {
    const known = { ipAddress: "1.2.3.4", userAgent: "Chrome" };
    expect(isNewLogin({ ipAddress: "5.6.7.8", userAgent: "Chrome" }, [known])).toBe(true);
    expect(isNewLogin({ ipAddress: "1.2.3.4", userAgent: "Firefox" }, [known])).toBe(true);
    expect(isNewLogin({ ipAddress: "5.6.7.8", userAgent: "Firefox" }, [known])).toBe(true);
  });

  it("treats a missing IP or user-agent consistently across sessions", () => {
    expect(isNewLogin({ userAgent: "Chrome" }, [{ ipAddress: "", userAgent: "Chrome" }])).toBe(false);
    expect(isNewLogin({ userAgent: "Chrome" }, [{ ipAddress: "1.2.3.4", userAgent: "Chrome" }])).toBe(true);
  });
});

describe("shouldSendWelcomeOnVerification", () => {
  it("sends only for a fresh verification with no existing session", () => {
    expect(shouldSendWelcomeOnVerification(true, false)).toBe(true);
    expect(shouldSendWelcomeOnVerification(true, true)).toBe(false);
    expect(shouldSendWelcomeOnVerification(false, false)).toBe(false);
    expect(shouldSendWelcomeOnVerification(false, true)).toBe(false);
  });
});

describe("describeUserAgent", () => {
  it("identifies common browsers and operating systems", () => {
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0")).toBe(
      "Chrome on Windows"
    );
    expect(describeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/605")).toBe(
      "Safari on iOS"
    );
    expect(describeUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0")).toBe(
      "Firefox on Linux"
    );
  });

  it("falls back safely for empty or unknown user-agents", () => {
    expect(describeUserAgent(null)).toBe("Unknown device");
    expect(describeUserAgent("   ")).toBe("Unknown device");
    expect(describeUserAgent("curl/8.0")).toBe("Browser on Unknown OS");
  });
});
