# Newsletters, digests and scheduled sends

FormO supports three kinds of recurring email. All three enqueue into the **same**
`outbound_messages` + `email_deliveries` pipeline and are sent by the single
`runDeliveryBatch()` worker. There is no second transport, queue or SMTP path.

| Kind | Audience | Authored by | Sent at |
| --- | --- | --- | --- |
| Platform newsletter | Opted-in FormO users | Platform admin, `/admin/newsletter` | Each user's local 09:00 |
| Activity digest | Opted-in FormO users | Generated from workspace stats | Each user's local 09:00 |
| Workspace schedule | A workspace's own contact lists | Workspace admin, `/non-dev/schedules` | Schedule's local hour/minute |

## Consent and suppression

- `User.newsletterSubscribed` defaults to `false`. Opt-in lives in **Account → Notifications**
  and is exposed through `GET/PATCH /api/account/preferences`. It is never derived from the
  onboarding `interest` or answers.
- `User.timezone` is an IANA identifier and defaults to `UTC`. It determines when that
  user's 9 AM window opens.
- Unsubscribe links are HMAC-signed with `FORMO_HMAC_PEPPER` and contain the recipient's
  email, so a signed-out user can unsubscribe without an account lookup. `POST
  /api/unsubscribe` clears the opt-in and upserts a global `Suppression` row. The response
  is identical whether or not an account exists.
- A suppressed address is skipped at **enqueue** time and again at **send** time. Provider
  bounce/complaint ingestion is not implemented yet; `suppressions.reason` reserves those
  values.
- Security and account email (verification, password reset, welcome, new-login alerts) is
  transactional and intentionally bypasses both the opt-in flag and suppression.

## Authoring a platform issue

The platform admin area is a **third, distinct surface** with its own `/admin` route tree,
shell and navigation. It shares no chrome or audience context with `/developer` or
`/non-dev`, and access is gated by the global `User.role === "admin"` — independent of both
workspace roles and the onboarding `interest`. `/admin` shows the platform overview;
`/admin/newsletter` is the composer.

An issue stores subject, HTML, optional plain text, an audience filter and an eligibility
timestamp (`publishAt`). Audience filters support `interest` and `role`. Only the newest
eligible issue is sent, and issues older than 27 hours are retired so every timezone gets
one 9 AM window. Issues can be canceled; only draft/canceled issues can be deleted.

Every system email gets a signed unsubscribe footer. Per-user placeholder substitution is
deliberately not supported — a platform issue is a static snapshot, as are workspace
broadcasts.

## Activity digest

The digest covers the last 24 hours across all of the recipient's workspace memberships:
new submissions, emails sent, pending and failed, plus the most active forms. It is rendered
per user at enqueue time, so no placeholder system is needed. It is a utility email, but it
still requires opt-in and carries the same unsubscribe link.

## Workspace schedules

`/non-dev/schedules` is available only to the non-developer audience; creating, editing,
pausing and deleting require a workspace `admin`/`owner` role. A schedule stores its own
IANA timezone and local hour/minute. The enqueue endpoint computes the next occurrence in
that timezone (including DST and half-hour offsets) via `src/lib/schedule-time.ts` and
advances `nextRunAt` after each run.

Recipients come from the workspace's contact lists. List ownership is validated against the
active workspace on every create/update, so one workspace cannot target another's lists.

## Delivery and deliverability

- Scheduling is done by an **external** cron-job.org job calling `/api/cron/digest`; it is
  not a Vercel Cron entry. See [scheduling.md](scheduling.md#4-newsletter-enqueue-external-cron-joborg-not-vercel-cron).
- SMTP credentials are the global `SMTP_*` environment variables. System messages have no
  organization, so sender resolution falls straight back to global SMTP. Workspace
  schedules use the workspace default sender, then global SMTP.
- The free Resend plan caps at 100 emails/day. Upgrade to Pro (50k/month, no daily cap)
  before opening the digest to all users, and verify SPF/DKIM/DMARC on `SMTP_FROM`.
- `NewsletterIssue` and `MessageSchedule` are created by migrations `0010_newsletter_issues`
  and `0009_newsletter_foundation`. Both must be applied before these routes are used.

## Implementation map

- `src/lib/newsletter.ts` — signed unsubscribe tokens, timezone and local-time helpers.
- `src/lib/schedule-time.ts` — pure DST-safe next-occurrence calculation.
- `src/server/services/message-enqueue.service.ts` — the single enqueue primitive.
- `src/server/services/newsletter.service.ts` — issues, audience filters, digest rendering.
- `src/server/services/message-schedule.service.ts` — workspace schedule CRUD and materialisation.
- `src/app/api/cron/digest/route.ts` — external-cron enqueue trigger.
- `src/server/auth/platform-admin.ts` — global role guard, distinct from workspace roles.
