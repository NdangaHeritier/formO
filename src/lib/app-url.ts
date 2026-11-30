/**
 * Canonical public origin used in emails and auth URLs.
 *
 * Never fall back to localhost just because an env value is missing: in a
 * deployed environment that produces dead links. Prefer the explicit origin,
 * then Vercel's injected hostname, and only use localhost for local dev.
 */
export function getAppUrl(): string {
  const explicit = process.env.BETTER_AUTH_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/\/+$/, "")}`;

  return "http://localhost:3000";
}
