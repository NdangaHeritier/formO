import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isValidTimezone } from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import {
  jsonErrorResponse,
  requireUser,
  validationErrorResponse,
} from "@/server/auth/authorization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const preferencesSchema = z
  .object({
    newsletterSubscribed: z.boolean().optional(),
    timezone: z
      .string()
      .trim()
      .min(1, "Enter a timezone")
      .refine(isValidTimezone, "Enter a valid IANA timezone")
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one preference must be provided",
  });

export async function GET() {
  try {
    const { user } = await requireUser();
    const preferences = await prisma.user.findUnique({
      where: { id: user.id },
      select: { newsletterSubscribed: true, timezone: true },
    });
    return NextResponse.json({
      newsletterSubscribed: preferences?.newsletterSubscribed ?? false,
      timezone: preferences?.timezone || "UTC",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await requireUser();
    const parsed = preferencesSchema.safeParse(await request.json());
    if (!parsed.success) {
      return validationErrorResponse(parsed.error, "Invalid notification preferences");
    }

    const existing = await prisma.user.findUnique({
      where: { id: user.id },
      select: { newsletterSubscribed: true },
    });
    const currentlySubscribed = existing?.newsletterSubscribed ?? false;
    const nextSubscribed = parsed.data.newsletterSubscribed ?? currentlySubscribed;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(parsed.data.timezone !== undefined ? { timezone: parsed.data.timezone } : {}),
        ...(parsed.data.newsletterSubscribed !== undefined
          ? {
              newsletterSubscribed: nextSubscribed,
              // Keep the original opt-in time when re-saving an active subscription.
              newsletterSubscribedAt: nextSubscribed
                ? currentlySubscribed
                  ? undefined
                  : new Date()
                : null,
            }
          : {}),
      },
      select: { newsletterSubscribed: true, timezone: true },
    });

    // Preferences only; newsletter delivery is handled by the outbound pipeline.
    return NextResponse.json({
      newsletterSubscribed: updated.newsletterSubscribed,
      timezone: updated.timezone || "UTC",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
