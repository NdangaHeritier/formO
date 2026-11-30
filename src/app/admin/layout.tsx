import { redirect } from "next/navigation";
import AdminShell from "@/components/Admin/AdminShell";
import { requirePlatformAdmin } from "@/server/auth/platform-admin";

/**
 * Standalone platform-admin surface. It shares no shell, navigation or audience
 * context with /developer or /non-dev; access is gated by the global user role.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const context = await requirePlatformAdmin().catch(() => null);
  if (!context) redirect("/login");

  return <AdminShell email={context.user.email}>{children}</AdminShell>;
}
