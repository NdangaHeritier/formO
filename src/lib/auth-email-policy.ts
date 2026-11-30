/**
 * Pure decisions for account notification emails. Kept free of DB and server
 * imports so they can be unit-tested without a database.
 */

export type SessionIdentity = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

function normalizedIp(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function normalizedUserAgent(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/**
 * True when a new session comes from an identity not seen in any existing
 * session. Any change in IP or user-agent counts as new. An empty history is
 * the user's first-ever session, which is not an alert-worthy "new login".
 */
export function isNewLogin(current: SessionIdentity, prior: SessionIdentity[]): boolean {
  if (prior.length === 0) return false;
  const ip = normalizedIp(current.ipAddress);
  const userAgent = normalizedUserAgent(current.userAgent);
  return !prior.some(
    (session) =>
      normalizedIp(session.ipAddress) === ip &&
      normalizedUserAgent(session.userAgent) === userAgent
  );
}

/**
 * The welcome email belongs to a fresh verification, not to a change of email
 * address (which reuses an already-verified account and has existing sessions).
 */
export function shouldSendWelcomeOnVerification(
  emailVerified: boolean,
  hasPriorSession: boolean
): boolean {
  return emailVerified && !hasPriorSession;
}

/** Compact device label for a login alert, with safe fallbacks for missing UAs. */
export function describeUserAgent(userAgent: string | null | undefined): string {
  const ua = normalizedUserAgent(userAgent);
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Windows NT 10/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Unknown OS";
  return `${browser} on ${os}`;
}
