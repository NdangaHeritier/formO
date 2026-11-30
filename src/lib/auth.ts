import { prismaAdapter } from "@better-auth/prisma-adapter";
import crypto from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { isTransactionalEmailConfigured, sendTransactionalEmail } from "./mailer";
import { escapeHtml, sendNewLoginEmail, sendWelcomeEmail } from "./auth-emails";
import { isNewLogin, shouldSendWelcomeOnVerification } from "./auth-email-policy";
import { prisma } from "./prisma";
import { getServerEnv } from "./env";
import { rejectSocialSignIn } from "@/server/auth/social-signin";

function trustedOrigins(): string[] {
  const env = getServerEnv();
  const extra = (env.TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return [...new Set([env.BETTER_AUTH_URL, ...extra])];
}

type SocialProviderConfig = {
  github?: { clientId: string; clientSecret: string };
  google?: { clientId: string; clientSecret: string };
};

/** Registers each provider only when both of its credentials are configured. */
function socialProviders(): SocialProviderConfig {
  const env = getServerEnv();
  const providers: SocialProviderConfig = {};

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }

  return providers;
}

function slugifyWorkspace(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "workspace"}-${suffix}`;
}

const emailConfigured = isTransactionalEmailConfigured();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  socialProviders: socialProviders(),
  trustedOrigins: trustedOrigins(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // Verification is mandatory in production; local development stays usable
    // without an SMTP sink.
    // Only enforce verification when we can actually deliver the email.
    requireEmailVerification: process.env.NODE_ENV === "production" && emailConfigured,
    async sendResetPassword({ user, url }) {
      if (!emailConfigured) return;
      const safeName = escapeHtml(user.name || "there");
      const safeUrl = escapeHtml(url);

      try {
        await sendTransactionalEmail({
          to: user.email,
          subject: "Reset your FormO password",
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;">
              <h2>Reset your FormO password</h2>
              <p>Hi ${safeName},</p>
              <p>Use the single-use link below to choose a new password for your FormO account:</p>
              <p style="margin:24px 0;">
                <a href="${safeUrl}" style="background:#111827;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;">
                  Reset Password
                </a>
              </p>
              <p style="color:#6b7280;font-size:13px;">If you did not request this email, you can ignore it safely.</p>
            </div>
          `,
          text: `Reset your FormO password: ${url}`,
        });
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.warn(
            "[auth] SMTP unavailable in development for reset email:",
            error instanceof Error ? error.message : error
          );
          console.info(`[auth] Development password reset URL for ${user.email}: ${url}`);
          return;
        }
        throw error;
      }
    },
  },
  emailVerification: {
    // Clicking the emailed link creates the session directly. This is what
    // lets the login flow require a fresh link on every password sign-in.
    autoSignInAfterVerification: true,
    // Better Auth 1.7 reads this from `emailVerification`, not from
    // `emailAndPassword` — the latter is silently ignored at runtime.
    async sendVerificationEmail({
      user,
      url,
    }: {
      user: { name?: string | null; email: string };
      url: string;
    }) {
      if (!emailConfigured) return;
      await sendTransactionalEmail({
        to: user.email,
        subject: "Your FormO sign-in link",
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#18181b;">
            <h2 style="margin:0 0 16px;">Your FormO sign-in link</h2>
            <p>Hi ${escapeHtml(user.name || "there")},</p>
            <p>Use the link below to finish signing in. It can only be used once and expires shortly.</p>
            <p style="margin:24px 0;">
              <a href="${escapeHtml(url)}" style="background:#18181b;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;">
                Sign in to FormO
              </a>
            </p>
            <p style="color:#71717a;font-size:13px;">If you did not try to sign in, you can ignore this email safely.</p>
          </div>
        `,
        text: `Your FormO sign-in link: ${url}\n\nIf you did not try to sign in, you can ignore this email.`,
      });
    },
    // One welcome per newly verified account. `afterEmailVerification` also
    // runs when an already-verified user changes address, so require that the
    // account has no sessions yet — that only happens on a fresh signup.
    afterEmailVerification: async (user: {
      id?: string;
      email?: string;
      name?: string | null;
      emailVerified?: boolean;
    }) => {
      if (!emailConfigured || !user.id || !user.email) return;
      const sessionCount = await prisma.session.count({ where: { userId: user.id } });
      if (!shouldSendWelcomeOnVerification(Boolean(user.emailVerified), sessionCount > 0)) return;
      await sendWelcomeEmail(user.email, user.name);
    },
  },
  user: {
    // Account settings exposes self-service deletion behind a confirmation.
    deleteUser: { enabled: true },
    additionalFields: {
      interest: {
        type: "string",
        required: false,
        defaultValue: "developer",
      },
    },
  },
  advanced: {
    database: {
      // Rely on PostgreSQL 18 DEFAULT uuidv7() for sequential UUID primary keys
      generateId: false,
    },
  },
  databaseHooks: {
    account: {
      create: {
        // Never link a social provider to an existing email. Tell the user
        // which method they originally used instead of silently merging.
        before: async (account) => {
          if (account.providerId !== "google" && account.providerId !== "github") return;
          const existing = await prisma.account.findMany({
            where: { userId: account.userId },
            select: { providerId: true },
          });
          if (existing.length === 0) return;
          rejectSocialSignIn(existing.map((item) => item.providerId));
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          const existingMembership = await prisma.member.findFirst({
            where: { userId: user.id },
            select: { id: true },
          });
          if (existingMembership) return;

          const workspaceName = `${user.name || "Personal"}'s Workspace`;
          await prisma.$transaction(async (tx) => {
            const org = await tx.organization.create({
              data: {
                name: workspaceName,
                slug: slugifyWorkspace(user.name || user.email),
              },
            });

            await tx.member.create({
              data: {
                organizationId: org.id,
                userId: user.id,
                role: "owner",
              },
            });
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (session.activeOrganizationId) {
            return { data: session };
          }
          const membership = await prisma.member.findFirst({
            where: { userId: session.userId },
            orderBy: { createdAt: "asc" },
            select: { organizationId: true },
          });
          if (!membership) {
            return { data: session };
          }
          return {
            data: {
              ...session,
              activeOrganizationId: membership.organizationId,
            },
          };
        },
        // Alert only for a genuinely new device/network, never on the first
        // session (that would collide with the welcome email) or on a repeat
        // login from an identity we have already seen.
        after: async (session) => {
          if (!emailConfigured) return;
          const [user, priorSessions] = await Promise.all([
            prisma.user.findUnique({
              where: { id: session.userId },
              select: { email: true, name: true },
            }),
            prisma.session.findMany({
              where: {
                userId: session.userId,
                ...(session.id ? { id: { not: session.id } } : {}),
              },
              select: { ipAddress: true, userAgent: true },
            }),
          ]);
          if (!user || !isNewLogin(session, priorSessions)) return;
          await sendNewLoginEmail({
            to: user.email,
            name: user.name,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
            occurredAt: session.createdAt ? new Date(session.createdAt) : new Date(),
          });
        },
      },
    },
  },
  plugins: [organization(), nextCookies()],
});
