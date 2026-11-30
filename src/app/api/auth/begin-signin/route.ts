import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "better-auth/crypto";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonErrorResponse, validationErrorResponse } from "@/server/auth/authorization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

/**
 * Step one of password sign-in. Validates the password, then emails a
 * verification link via the configured Resend SMTP transport. The link's
 * verification endpoint creates the session (`autoSignInAfterVerification`),
 * so no session exists until the mailbox confirms control of the address.
 *
 * The response is intentionally identical for unknown emails and bad
 * passwords so it cannot be used to enumerate accounts.
 */
export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validationErrorResponse(parsed.error, "Invalid sign-in request");

    const { email, password } = parsed.data;
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true },
    });
    const account = user
      ? await prisma.account.findFirst({
          where: { userId: user.id, providerId: "credential" },
          select: { password: true },
        })
      : null;

    if (!user || !account?.password) {
      return NextResponse.json({ status: true });
    }

    const passwordMatches = await verifyPassword({ hash: account.password, password });
    if (!passwordMatches) {
      return NextResponse.json({ status: true });
    }

    // Every sign-in requires a fresh link, including for previously verified
    // accounts. Clearing the flag also makes Better Auth willing to send one.
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: false },
    });
    await auth.api.sendVerificationEmail({
      body: { email: user.email, callbackURL: "/dashboard" },
    });

    return NextResponse.json({ status: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
