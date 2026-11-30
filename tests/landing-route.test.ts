import { describe, expect, it } from "vitest";
import { resolveLandingRoute } from "../src/lib/landing-route";

describe("resolveLandingRoute", () => {
  it("sends platform admins to /admin regardless of their onboarding interest", () => {
    expect(resolveLandingRoute({ role: "admin", interest: "non_developer" })).toBe("/admin");
    expect(resolveLandingRoute({ role: "admin", interest: "developer" })).toBe("/admin");
    expect(resolveLandingRoute({ role: "admin", interest: null })).toBe("/admin");
  });

  it("uses interest only for non-admin accounts", () => {
    expect(resolveLandingRoute({ role: "user", interest: "developer" })).toBe("/developer");
    expect(resolveLandingRoute({ role: "user", interest: "non_developer" })).toBe("/non-dev");
    expect(resolveLandingRoute({ role: "user", interest: "non-developer" })).toBe("/non-dev");
  });

  it("falls back to onboarding when interest is unknown", () => {
    expect(resolveLandingRoute({ role: "user", interest: null })).toBe("/signup/select-interest");
    expect(resolveLandingRoute({})).toBe("/signup/select-interest");
  });
});
