import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyUnsubscribeToken } from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import { HttpError, jsonErrorResponse, validationErrorResponse } from "@/server/auth/authorization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const unsubscribeSchema = z.object({ token: z.string().trim().min(1, "Missing unsubscribe token") });

/** Token-only lookup: no account query, so it cannot disclose email existence. */
export async function GET(request: NextRequest) {
  const verified = verifyUnsubscribeToken(request.nextUrl.searchParams.get("token") ?? "");
  return NextResponse.json({
    valid: verified !== null,
    ...(verified ? { email: verified.email } : {}),
  });
}

export async function POST(request: NextRequest) {
  try {
    const parsed = unsubscribeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return validationErrorResponse(parsed.error, "Invalid unsubscribe request");
    }

    const verified = verifyUnsubscribeToken(parsed.data.token);
    if (!verified) {
      throw new HttpError(400, "Invalid or expired unsubscribe link");
    }

    // updateMany keeps the response identical whether or not an account exists.
    await prisma.user.updateMany({
      where: { email: { equals: verified.email, mode: "insensitive" } },
      data: { newsletterSubscribed: false, newsletterSubscribedAt: null },
    });
    await prisma.suppression.upsert({
      where: { email: verified.email },
      create: { email: verified.email, reason: "unsubscribed" },
      update: { reason: "unsubscribed" },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
