import { afterEach, describe, expect, it, vi } from "vitest";
import { getAppUrl } from "../src/lib/app-url";

const originalAuth = process.env.BETTER_AUTH_URL;
const originalVercel = process.env.VERCEL_URL;

afterEach(() => {
  if (originalAuth === undefined) delete process.env.BETTER_AUTH_URL;
  else process.env.BETTER_AUTH_URL = originalAuth;
  if (originalVercel === undefined) delete process.env.VERCEL_URL;
  else process.env.VERCEL_URL = originalVercel;
});

describe("getAppUrl", () => {
  it("prefers the explicit production origin and strips trailing slashes", () => {
    process.env.BETTER_AUTH_URL = "https://www.tryformo.tech/";
    process.env.VERCEL_URL = "form-abc.vercel.app";
    expect(getAppUrl()).toBe("https://www.tryformo.tech");
  });

  it("falls back to the Vercel hostname over localhost", () => {
    delete process.env.BETTER_AUTH_URL;
    process.env.VERCEL_URL = "form-abc.vercel.app";
    expect(getAppUrl()).toBe("https://form-abc.vercel.app");
  });

  it("only uses localhost with no deployed origin at all", () => {
    delete process.env.BETTER_AUTH_URL;
    delete process.env.VERCEL_URL;
    expect(getAppUrl()).toBe("http://localhost:3000");
  });
});
