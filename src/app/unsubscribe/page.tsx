"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import FormButton from "@/components/Global/FormButton";
import { Icon } from "@/components/Global/Icon";
import { useToast } from "@/components/Global/Toast";

type VerifyResponse = { valid: boolean; email?: string };
type UnsubscribeState = "checking" | "valid" | "invalid" | "done";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const toast = useToast();
  const [status, setStatus] = useState<UnsubscribeState>("checking");
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      Promise.resolve().then(() => setStatus("invalid"));
      return;
    }
    let cancelled = false;
    fetch(`/api/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not verify unsubscribe link");
        const data = (await response.json()) as VerifyResponse;
        if (cancelled) return;
        setEmail(data.email ?? null);
        setStatus(data.valid ? "valid" : "invalid");
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("invalid");
        toast.error("Could not verify this unsubscribe link.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, toast]);

  const confirmUnsubscribe = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        toast.error("Could not unsubscribe. Please try again.");
        return;
      }
      setStatus("done");
      toast.success("You have been unsubscribed from FormO emails.");
    } catch {
      toast.error("Could not unsubscribe. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-12 dark:bg-zinc-950">
      <div className="grid w-full max-w-md grid-cols-1 gap-4 rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/40">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          Unsubscribe from FormO emails
        </h1>

        {status === "checking" && (
          <p role="status" className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Icon name="Loader" size={15} className="animate-spin" />
            Checking your unsubscribe link…
          </p>
        )}

        {status === "invalid" && (
          <>
            <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">
              This unsubscribe link is invalid or has expired. You can manage your preferences from
              your account settings.
            </p>
            <FormButton variant="secondary" onClick={() => router.push("/developer/account")}>
              Manage notification settings
            </FormButton>
          </>
        )}

        {status === "valid" && (
          <>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              {email
                ? `We will stop sending FormO product emails to ${email}. Transactional messages about your account and forms are not affected.`
                : "We will stop sending FormO product emails to this address. Transactional messages about your account and forms are not affected."}
            </p>
            <FormButton variant="primary" disabled={busy} onClick={confirmUnsubscribe}>
              {busy ? (
                <>
                  <Icon name="Loader" size={15} className="animate-spin" />
                  Unsubscribing…
                </>
              ) : (
                "Confirm unsubscribe"
              )}
            </FormButton>
          </>
        )}

        {status === "done" && (
          <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">
            You have been unsubscribed. We will no longer send FormO product emails to this address.
          </p>
        )}

        <Link
          href="/"
          className="w-fit rounded-lg text-sm font-medium text-zinc-500 underline underline-offset-4 outline-0 hover:text-zinc-800 focus-visible:ring-3 focus-visible:ring-zinc-300/50 dark:text-zinc-400 dark:hover:text-zinc-200 dark:focus-visible:ring-zinc-600/50"
        >
          Back to FormO
        </Link>
      </div>
    </main>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-white px-4 dark:bg-zinc-950">
          <p role="status" className="text-sm text-zinc-500 dark:text-zinc-400">
            Loading…
          </p>
        </main>
      }
    >
      <UnsubscribeContent />
    </Suspense>
  );
}
