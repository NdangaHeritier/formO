import { describeUserAgent } from "./auth-email-policy";
import { getServerEnv } from "./env";
import { sendTransactionalEmail } from "./mailer";

/**
 * Account notification emails. These are transactional/security messages, not
 * newsletter mail: they use the same SMTP credentials but deliberately bypass
 * newsletter opt-in and the suppression list.
 */

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function appUrl(): string {
  return getServerEnv().BETTER_AUTH_URL.replace(/\/+$/, "");
}

function shell(title: string, body: string): string {
  return `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#18181b;">
      <h2 style="margin:0 0 16px;">${title}</h2>
      ${body}
      <p style="color:#71717a;font-size:12px;margin-top:32px;">
        FormO &middot; This is an account notification, not marketing email.
      </p>
    </div>
  `;
}

function link(url: string, label: string): string {
  const safeUrl = escapeHtml(url);
  return `<a href="${safeUrl}" style="background:#18181b;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;">${escapeHtml(label)}</a>`;
}

function warn(label: string, error: unknown): void {
  console.warn(`[auth] ${label} email failed:`, error instanceof Error ? error.message : error);
}

/** Sent once, after the user verifies a newly created account. */
export async function sendWelcomeEmail(to: string, name: string | null | undefined): Promise<void> {
  const safeName = escapeHtml(name || "there");
  const dashboard = `${appUrl()}/dashboard`;
  const docs = `${appUrl()}/docs`;
  try {
    await sendTransactionalEmail({
      to,
      subject: "Welcome to FormO",
      html: shell(
        "Welcome to FormO",
        `<p>Hi ${safeName},</p>
         <p>Your email is verified and your workspace is ready. Here are three things to get started:</p>
         <ol style="padding-left:20px;line-height:1.8;">
           <li>Create a form and share its link or embed it.</li>
           <li>Invite a teammate to your workspace.</li>
           <li>Read the docs to connect your own sender or embed a form.</li>
         </ol>
         <p style="margin:24px 0;">${link(dashboard, "Open your dashboard")}</p>
         <p style="color:#71717a;font-size:13px;">
           Prefer not to hear about product updates? You can opt out any time in Account &rarr; Notifications.
         </p>
         <p style="color:#71717a;font-size:13px;">Docs: <a href="${escapeHtml(docs)}">${escapeHtml(docs)}</a></p>`
      ),
      text: `Welcome to FormO, ${name || "there"}!\n\nYour email is verified and your workspace is ready.\n\nDashboard: ${dashboard}\nDocs: ${docs}\n\nYou can opt out of product updates in Account -> Notifications.`,
    });
  } catch (error) {
    warn("welcome", error);
  }
}

/** Sent when a session originates from an IP/user-agent not seen before. */
export async function sendNewLoginEmail(input: {
  to: string;
  name: string | null | undefined;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
  occurredAt: Date;
}): Promise<void> {
  const safeName = escapeHtml(input.name || "there");
  const device = escapeHtml(describeUserAgent(input.userAgent));
  const ip = escapeHtml(input.ipAddress?.trim() || "Unavailable");
  const when = escapeHtml(input.occurredAt.toUTCString());
  const dashboard = `${appUrl()}/dashboard`;
  try {
    await sendTransactionalEmail({
      to: input.to,
      subject: "New sign-in to your FormO account",
      html: shell(
        "New sign-in detected",
        `<p>Hi ${safeName},</p>
         <p>We noticed a sign-in to your FormO account from a device or network we haven't seen before:</p>
         <table style="border-collapse:collapse;margin:16px 0;font-size:14px;">
           <tr><td style="padding:4px 16px 4px 0;color:#71717a;">When</td><td>${when}</td></tr>
           <tr><td style="padding:4px 16px 4px 0;color:#71717a;">Device</td><td>${device}</td></tr>
           <tr><td style="padding:4px 16px 4px 0;color:#71717a;">IP address</td><td>${ip}</td></tr>
         </table>
         <p>If this was you, you can ignore this email. If it wasn't, open FormO and revoke the unfamiliar session in Account &rarr; Sessions, then change your password.</p>
         <p style="margin:24px 0;">${link(dashboard, "Review account activity")}</p>`
      ),
      text: `New sign-in to your FormO account\n\nWhen: ${when}\nDevice: ${input.userAgent || "Unknown device"}\nIP address: ${input.ipAddress || "Unavailable"}\n\nIf this wasn't you, review your sessions and change your password.\n\n${dashboard}`,
    });
  } catch (error) {
    warn("new-login", error);
  }
}
