/**
 * Single source of truth for where a signed-in user lands.
 *
 * Platform admins are a third audience: they go to `/admin` regardless of the
 * onboarding `interest` stored on their account. Developer/non-developer
 * routing applies only to everyone else.
 */
export function resolveLandingRoute(user: {
  role?: string | null;
  interest?: string | null;
}): string {
  if (user.role === "admin") return "/admin";
  if (user.interest === "developer") return "/developer";
  if (user.interest === "non_developer" || user.interest === "non-developer") return "/non-dev";
  return "/signup/select-interest";
}
