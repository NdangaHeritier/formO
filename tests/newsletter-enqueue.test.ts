import { describe, expect, it } from "vitest";
import {
  digestUnsubscribeFooter,
  matchesAudienceFilter,
  renderDigestEmail,
} from "../src/server/services/newsletter.service";
import { unsubscribeToken, verifyUnsubscribeToken } from "../src/lib/newsletter";

process.env.FORMO_HMAC_PEPPER ??= "unittests-hmac-pepper-at-least-32-chars";
process.env.BETTER_AUTH_URL ??= "http://localhost:3000";

describe("matchesAudienceFilter", () => {
  it("matches everyone when no filter is set", () => {
    const user = { interest: "developer", role: "user" };
    expect(matchesAudienceFilter(user, null)).toBe(true);
    expect(matchesAudienceFilter(user, undefined)).toBe(true);
    expect(matchesAudienceFilter(user, {})).toBe(true);
  });

  it("filters by interest and role independently and together", () => {
    const dev = { interest: "developer", role: "user" };
    const nonDev = { interest: "non_developer", role: "admin" };
    expect(matchesAudienceFilter(dev, { interest: "developer" })).toBe(true);
    expect(matchesAudienceFilter(dev, { interest: "non_developer" })).toBe(false);
    expect(matchesAudienceFilter(nonDev, { role: "admin" })).toBe(true);
    expect(matchesAudienceFilter(nonDev, { role: "user" })).toBe(false);
    expect(matchesAudienceFilter(nonDev, { interest: "developer", role: "admin" })).toBe(false);
    expect(matchesAudienceFilter(nonDev, { interest: "non_developer", role: "admin" })).toBe(true);
  });
});

describe("digestUnsubscribeFooter", () => {
  it("contains a verifiable signed token link", () => {
    const footer = digestUnsubscribeFooter("User@Example.com");
    expect(footer.url).toMatch(/^http:\/\/localhost:3000\/unsubscribe\?token=/);
    const token = decodeURIComponent(footer.url.split("token=")[1]);
    expect(verifyUnsubscribeToken(token)?.email).toBe("user@example.com");
    expect(footer.html).toContain("/unsubscribe?token=");
    expect(footer.text).toContain("Unsubscribe");
  });

  it("escapes nothing from the token because it is URL-safe base64url", () => {
    const footer = digestUnsubscribeFooter("a+b@example.com");
    expect(footer.html).not.toContain("<script>");
    expect(footer.url).not.toContain("+");
  });
});

describe("renderDigestEmail", () => {
  const base = {
    name: "Ada",
    email: "ada@example.com",
    periodLabel: "in the last 24 hours",
    submissions: 3,
    sent: 12,
    failed: 1,
    pending: 2,
    dashboardUrl: "http://localhost:3000/dashboard",
    unsubscribeHtml: "<footer>unsub</footer>",
    unsubscribeText: "unsub",
  };

  it("renders all four counters", () => {
    const email = renderDigestEmail(base);
    expect(email.subject).toContain("Your FormO activity");
    for (const value of ["New submissions", "Emails sent", "Emails pending", "Emails failed"]) {
      expect(email.html).toContain(value);
      expect(email.text).toContain(value);
    }
    expect(email.html).toContain(">3</td>");
    expect(email.html).toContain(">12</td>");
    expect(email.text).toContain("New submissions: 3");
  });

  it("escapes user-controlled names and form titles", () => {
    const email = renderDigestEmail({
      ...base,
      name: '<script>alert("x")</script>',
      topForms: [{ title: "<img src=x onerror=alert(1)>", count: 4 }],
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("&lt;img src=x");
    expect(email.text).toContain("<script>");
  });

  it("omits the top-forms section when there is no data", () => {
    expect(renderDigestEmail(base).html).not.toContain("Most active forms");
    expect(
      renderDigestEmail({ ...base, topForms: [{ title: "Contact us", count: 2 }] }).html
    ).toContain("Most active forms");
  });
});

describe("unsubscribe tokens used in system mail", () => {
  it("round-trips the recipient email", () => {
    const token = unsubscribeToken("newsletter@example.com");
    expect(verifyUnsubscribeToken(token)?.email).toBe("newsletter@example.com");
    expect(verifyUnsubscribeToken(`${token}x`)).toBeNull();
  });
});
