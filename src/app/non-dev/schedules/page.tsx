"use client";

import { useCallback, useEffect, useState } from "react";
import NonDevShell from "@/components/Non-Developer/NonDevShell";
import FormButton from "@/components/Global/FormButton";
import ConfirmDialog from "@/components/Global/ConfirmDialog";
import { InputField } from "@/components/Global/InputField";
import { TextAreaField } from "@/components/Global/TextAreaField";
import { useToast } from "@/components/Global/Toast";
import { canManageWorkspace, useWorkspaceRole } from "@/lib/hooks/use-workspace-role";

type ContactList = { id: string; name: string };
type Schedule = {
  id: string;
  name: string;
  timezone: string;
  hour: number;
  minute: number;
  subject: string;
  htmlBody: string;
  listIds: string[];
  enabled: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
};
type ListsResponse = { lists: ContactList[] };
type SchedulesResponse = { schedules: Schedule[] };

const pad = (value: number) => String(value).padStart(2, "0");
const timeValue = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

export default function SchedulesPage() {
  const toast = useToast();
  const role = useWorkspaceRole();
  const canManage = canManageWorkspace(role);

  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [lists, setLists] = useState<ContactList[]>([]);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [time, setTime] = useState(() => timeValue(9, 0));
  const [selectedLists, setSelectedLists] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/non-dev/schedules").then(async (res) =>
        res.ok ? ((await res.json()) as SchedulesResponse) : Promise.reject()
      ),
      fetch("/api/non-dev/lists").then(async (res) =>
        res.ok ? ((await res.json()) as ListsResponse) : Promise.reject()
      ),
    ])
      .then(([s, l]) => {
        setSchedules(s.schedules ?? []);
        setLists(l.lists ?? []);
        setFailed(false);
      })
      .catch(() => {
        setFailed(true);
        toast.error("Could not load scheduled newsletters.");
      })
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const create = async () => {
    if (!name.trim() || !subject.trim() || !htmlBody.trim()) {
      toast.error("Add a name, subject and HTML body.");
      return;
    }
    if (selectedLists.length === 0) {
      toast.error("Choose at least one contact list.");
      return;
    }
    const [hour, minute] = time.split(":").map(Number);
    setBusy("create");
    try {
      const response = await fetch("/api/non-dev/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          subject: subject.trim(),
          htmlBody,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          hour,
          minute,
          listIds: selectedLists,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error ?? "Could not create the schedule.");
        return;
      }
      toast.success("Newsletter scheduled. It will be sent at your local time each day.");
      setName("");
      setSubject("");
      setHtmlBody("");
      setSelectedLists([]);
      load();
    } catch {
      toast.error("Could not create the schedule.");
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (schedule: Schedule) => {
    setBusy(`toggle:${schedule.id}`);
    try {
      const response = await fetch(`/api/non-dev/schedules/${encodeURIComponent(schedule.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !schedule.enabled }),
      });
      if (!response.ok) throw new Error("toggle failed");
      toast.success(schedule.enabled ? "Schedule paused." : "Schedule resumed.");
      load();
    } catch {
      toast.error("Could not update this schedule.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!confirmId) return;
    const id = confirmId;
    setConfirmId(null);
    setBusy(`delete:${id}`);
    try {
      const response = await fetch(`/api/non-dev/schedules/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("delete failed");
      toast.success("Schedule deleted.");
      load();
    } catch {
      toast.error("Could not delete this schedule.");
    } finally {
      setBusy(null);
    }
  };

  const toggleList = (id: string) =>
    setSelectedLists((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );

  const cardClass =
    "rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5";

  return (
    <NonDevShell>
      <section className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-5">
        <div className="grid grid-cols-1 gap-1">
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Scheduled newsletters
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Send the same message to your contact lists at a fixed local time every day. Scheduled
            sends use your workspace sender and the same delivery pipeline as other messages.
          </p>
        </div>

        {failed ? (
          <div className={cardClass}>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Scheduled newsletters could not be loaded.
            </p>
            <div className="mt-3">
              <FormButton variant="secondary" onClick={load}>
                Retry
              </FormButton>
            </div>
          </div>
        ) : (
          <>
            {canManage && (
              <div className={`${cardClass} grid grid-cols-1 gap-4`}>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">
                  New scheduled newsletter
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    type="text"
                    name="name"
                    id="schedule-name"
                    label="Name"
                    placeholder="e.g. Daily digest"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  <InputField
                    type="text"
                    name="subject"
                    id="schedule-subject"
                    label="Subject"
                    placeholder="Today in your workspace"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                  />
                </div>
                <label htmlFor="schedule-time" className="grid grid-cols-1 gap-2">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Send time (your timezone)
                  </span>
                  <input
                    id="schedule-time"
                    type="time"
                    value={time}
                    onChange={(event) => setTime(event.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-100/80 px-4 py-2 text-zinc-800 outline-none focus:ring-3 focus:ring-zinc-300/40 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-200"
                  />
                </label>
                <TextAreaField
                  name="htmlBody"
                  id="schedule-html"
                  label="HTML body"
                  rows={8}
                  placeholder="<h2>Today&apos;s update</h2>"
                  value={htmlBody}
                  onChange={(event) => setHtmlBody(event.target.value)}
                />
                <fieldset className="grid grid-cols-1 gap-2">
                  <legend className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Contact lists
                  </legend>
                  {lists.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      Create a contact list first.
                    </p>
                  ) : (
                    lists.map((list) => (
                      <label key={list.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedLists.includes(list.id)}
                          onChange={() => toggleList(list.id)}
                          className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                        />
                        {list.name}
                      </label>
                    ))
                  )}
                </fieldset>
                <div>
                  <FormButton variant="primary" disabled={busy !== null} onClick={create}>
                    {busy === "create" ? "Creating…" : "Create schedule"}
                  </FormButton>
                </div>
              </div>
            )}

            <div className={cardClass}>
              <h2 className="mb-3 font-semibold text-zinc-900 dark:text-zinc-100">Your schedules</h2>
              {loading ? (
                <div className="grid grid-cols-1 gap-2" aria-busy="true">
                  <div className="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-12 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                </div>
              ) : schedules.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No scheduled newsletters yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {schedules.map((schedule) => (
                    <div
                      key={schedule.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <div className="grid min-w-0 grid-cols-1 gap-0.5">
                        <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {schedule.name}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {timeValue(schedule.hour, schedule.minute)} {schedule.timezone} &middot;{" "}
                          {schedule.enabled ? "active" : "paused"} &middot; next{" "}
                          {schedule.nextRunAt
                            ? new Date(schedule.nextRunAt).toLocaleString()
                            : "not scheduled"}
                        </span>
                      </div>
                      {canManage && (
                        <div className="flex flex-wrap items-center gap-2">
                          <FormButton
                            variant="secondary"
                            disabled={busy !== null}
                            onClick={() => toggle(schedule)}
                          >
                            {schedule.enabled ? "Pause" : "Resume"}
                          </FormButton>
                          <FormButton
                            variant="danger"
                            disabled={busy !== null}
                            onClick={() => setConfirmId(schedule.id)}
                          >
                            Delete
                          </FormButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <ConfirmDialog
          open={confirmId !== null}
          title="Delete schedule?"
          description="Past sends will remain in your message history."
          confirmLabel="Delete"
          onConfirm={remove}
          onCancel={() => setConfirmId(null)}
        />
      </section>
    </NonDevShell>
  );
}
