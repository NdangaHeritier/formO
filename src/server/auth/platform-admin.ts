import { HttpError, requireUser } from "@/server/auth/authorization";

/** Platform-wide admin role is independent of any workspace/organization role. */
export function isPlatformAdmin(role: string): boolean {
  return role === "admin";
}

/**
 * Guard for platform-only surfaces such as newsletter authoring. Unlike the
 * workspace guards, this checks the user record's global role only.
 */
export async function requirePlatformAdmin() {
  const context = await requireUser();
  if (!isPlatformAdmin(context.user.role)) {
    throw new HttpError(403, "Platform admin required");
  }
  return context;
}
