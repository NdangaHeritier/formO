"use client";

import { useCallback, useEffect, useState } from "react";
import FormButton from "@/components/Global/FormButton";
import { InputField } from "@/components/Global/InputField";
import { TextAreaField } from "@/components/Global/TextAreaField";
import ConfirmDialog from "@/components/Global/ConfirmDialog";
import { useToast } from "@/components/Global/Toast";

type AudienceFilter = { interest?: "developer" | "non_developer"; role?: string };
type Issue = {
  id: string;
  subject: string;
  htmlBody: string;
  textBody: string | null;
  audienceFilter: AudienceFilter | null;
  publishAt: string;
  status: "draft" | "scheduled" | "sent" | "canceled";
  createdAt: string;
};
type ListResponse = { issues: Issue[]; audienceCount: number };

const statusClass: Record<Issue["status"], string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  scheduled: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  sent: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  canceled: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
};

function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NewsletterCompose() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [audienceCount, setAudienceCount] = useState(0);

  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [textBody, setTextBody] = useState("");
  const [interest, setInterest] = useState<"" | "developer" | "non_developer">("");
  const [role, setRole] = useState("");
  const [publishAt, setPublishAt] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000))
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/newsletter")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load newsletter issues");
        return (await response.json()) as ListResponse;
      })
      .then((data) => {
        setIssues(data.issues ?? []);
        setAudienceCount(data.audienceCount ?? 0);
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
        toast.error("Could not load newsletter issues.");
      })
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const save = async () => {
    if (!subject.trim() || !htmlBody.trim()) {
      toast.error("Add a subject and an HTML body before saving.");
      return;
    }
    setBusy("save");
    try {
      const filter: AudienceFilter | null =
        interest || role.trim()
          ? {
              ...(interest ? { interest } : {}),
              ...(role.trim() ? { role: role.trim() } : {}),
            }
          : null;
      const response = await fetch("/api/admin/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          htmlBody,
          ...(textBody.trim() ? { textBody } : {}),
          ...(filter ? { audienceFilter: filter } : {}),
          publishAt: new Date(publishAt).toISOString(),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not schedule the newsletter.");
        return;
      }
      toast.success("Newsletter scheduled for each subscriber's next local 9:00 AM.");
      setSubject("");
      setHtmlBody("");
      setTextBody("");
      load();
    } catch {
      toast.error("Could not schedule the newsletter.");
    } finally {
      setBusy(null);
    }
  };

  const cancelIssue = async (id: string) => {
    setBusy(`cancel:${id}`);
    try {
      const response = await fetch(`/api/admin/newsletter/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "canceled" }),
      });
      if (!response.ok) throw new Error("cancel failed");
      toast.success("Issue canceled.");
      load();
    } catch {
      toast.error("Could not cancel this issue.");
    } finally {
      setBusy(null);
    }
  };

  const removeIssue = async () => {
    if (!confirmId) return;
    const id = confirmId;
    setConfirmId(null);
    setBusy(`delete:${id}`);
    try {
      const response = await fetch(`/api/admin/newsletter/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not delete this issue.");
        return;
      }
      toast.success("Issue deleted.");
      load();
    } catch {
      toast.error("Could not delete this issue.");
    } finally {
      setBusy(null);
    }
  };

  const cardClass =
    "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5";

  return (
    <section className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-1">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Newsletter composer</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Compose one issue for all opted-in subscribers. It is delivered at 9:00 AM in each
          subscriber&apos;s own timezone.
        </p>
      </div>

      {failed ? (
        <div className={cardClass}>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Newsletter issues could not be loaded.
          </p>
          <div className="mt-3">
            <FormButton variant="secondary" onClick={load}>
              Retry
            </FormButton>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className={`${cardClass} grid grid-cols-1 gap-4`}>
              <InputField
                type="text"
                name="subject"
                id="newsletter-subject"
                label="Subject"
                placeholder="What's new in FormO"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label htmlFor="newsletter-interest" className="grid grid-cols-1 gap-2">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">Audience</span>
                  <select
                    id="newsletter-interest"
                    value={interest}
                    onChange={(event) =>
                      setInterest(event.target.value as "" | "developer" | "non_developer")
                    }
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-100/80 px-4 py-2 text-zinc-800 outline-none focus:ring-3 focus:ring-zinc-300/40 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-200"
                  >
                    <option value="">All subscribers</option>
                    <option value="developer">Developers</option>
                    <option value="non_developer">Non-developers</option>
                  </select>
                </label>
                <InputField
                  type="text"
                  name="role"
                  id="newsletter-role"
                  label="Role (optional)"
                  placeholder="e.g. user"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                />
              </div>
              <label htmlFor="newsletter-publish" className="grid grid-cols-1 gap-2">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Eligible from
                </span>
                <input
                  id="newsletter-publish"
                  type="datetime-local"
                  value={publishAt}
                  onChange={(event) => setPublishAt(event.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-100/80 px-4 py-2 text-zinc-800 outline-none focus:ring-3 focus:ring-zinc-300/40 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-200"
                />
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                  Subscribers receive the newest eligible issue at their next local 9:00 AM.
                </span>
              </label>
              <TextAreaField
                name="htmlBody"
                id="newsletter-html"
                label="HTML body"
                rows={12}
                placeholder="<h2>What's new</h2>"
                value={htmlBody}
                onChange={(event) => setHtmlBody(event.target.value)}
              />
              <TextAreaField
                name="textBody"
                id="newsletter-text"
                label="Plain text (optional)"
                rows={4}
                placeholder="What's new in FormO"
                value={textBody}
                onChange={(event) => setTextBody(event.target.value)}
              />
              <div className="flex flex-wrap items-center gap-3">
                <FormButton variant="primary" disabled={busy !== null} onClick={save}>
                  {busy === "save" ? "Scheduling…" : "Schedule issue"}
                </FormButton>
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                  {audienceCount} opted-in subscriber{audienceCount === 1 ? "" : "s"} total
                </span>
              </div>
            </div>

            <div className={`${cardClass} grid grid-cols-1 gap-3`}>
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Preview</h2>
              {htmlBody.trim() ? (
                <iframe
                  title="Newsletter preview"
                  sandbox=""
                  srcDoc={htmlBody}
                  className="min-h-80 w-full rounded-xl border border-zinc-200 bg-white dark:border-zinc-800"
                />
              ) : (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Add an HTML body to see a preview.
                </p>
              )}
            </div>
          </div>

          <div className={cardClass}>
            <h2 className="mb-3 font-semibold text-zinc-900 dark:text-zinc-100">Issues</h2>
            {loading ? (
              <div className="grid grid-cols-1 gap-2" aria-busy="true">
                <div className="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
              </div>
            ) : issues.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">No issues yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                  >
                    <div className="grid min-w-0 grid-cols-1 gap-0.5">
                      <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {issue.subject}
                      </span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {new Date(issue.publishAt).toLocaleString()} &middot;{" "}
                        {issue.audienceFilter?.interest ?? "all subscribers"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass[issue.status]}`}
                      >
                        {issue.status}
                      </span>
                      {issue.status === "scheduled" && (
                        <FormButton
                          variant="secondary"
                          disabled={busy !== null}
                          onClick={() => cancelIssue(issue.id)}
                        >
                          Cancel
                        </FormButton>
                      )}
                      {(issue.status === "draft" || issue.status === "canceled") && (
                        <FormButton
                          variant="danger"
                          disabled={busy !== null}
                          onClick={() => setConfirmId(issue.id)}
                        >
                          Delete
                        </FormButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmId !== null}
        title="Delete newsletter issue?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={removeIssue}
        onCancel={() => setConfirmId(null)}
      />
    </section>
  );
}
