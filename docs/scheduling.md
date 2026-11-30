# Scheduling the FormO worker

**The delivery worker alone does nothing.** `POST /api/cron/deliver` only sends mail when
something calls it. A scheduler must hit it — every minute is a good default — and the
maintenance endpoint once a day. Both require the same `CRON_SECRET`.

All examples below assume `CRON_SECRET` is set to the same 32+ character value the server uses.
For a Vercel + Neon deployment, see [docs/deployment.md](deployment.md) for the database
environment variables and the `vercel.json` already in this repository.

## 1. Vercel Cron (`vercel.json`)

```json
{
  "crons": [
    { "path": "/api/cron/deliver", "schedule": "* * * * *" },
    { "path": "/api/cron/maintenance", "schedule": "17 3 * * *" }
  ]
}
```

Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when `CRON_SECRET` is
configured in the project's environment variables. Keep the variable name exactly `CRON_SECRET`.

## 2. systemd timer pair

`/etc/systemd/system/formo-deliver.service`:

```ini
[Unit]
Description=FormO delivery batch

[Service]
Type=oneshot
Environment=CRON_SECRET=replace-with-the-server-secret
ExecStart=/usr/bin/curl --fail --silent --show-error \
  -X POST -H "Authorization: Bearer ${CRON_SECRET}" \
  https://formo.example.com/api/cron/deliver
```

`/etc/systemd/system/formo-deliver.timer`:

```ini
[Unit]
Description=Run FormO delivery every minute

[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
AccuracySec=5s

[Install]
WantedBy=timers.target
```

`/etc/systemd/system/formo-maintenance.service`:

```ini
[Unit]
Description=FormO daily maintenance

[Service]
Type=oneshot
Environment=CRON_SECRET=replace-with-the-server-secret
ExecStart=/usr/bin/curl --fail --silent --show-error \
  -X POST -H "Authorization: Bearer ${CRON_SECRET}" \
  https://formo.example.com/api/cron/maintenance
```

`/etc/systemd/system/formo-maintenance.timer`:

```ini
[Unit]
Description=FormO maintenance daily

[Timer]
OnCalendar=*-*-* 03:17:00
Persistent=true

[Install]
WantedBy=timers.target
```

Enable with:

```sh
systemctl daemon-reload
systemctl enable --now formo-deliver.timer formo-maintenance.timer
```

## 3. Plain curl (any scheduler, e.g. crontab)

```sh
# Deliver every minute
* * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://formo.example.com/api/cron/deliver

# Maintain daily
17 3 * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://formo.example.com/api/cron/maintenance
```

Immediate manual checks:

```sh
curl -i -X POST -H "Authorization: Bearer $CRON_SECRET" https://formo.example.com/api/cron/maintenance
curl -i "https://formo.example.com/api/health?ready=1"
```

`GET /api/health?ready=1` should report at least 30 days of headroom on each of the four
partitioned tables. `staleQueue` and non-empty default partitions are warnings in the body
but do not change the 200/503 status.

## 4. Newsletter enqueue (external cron-job.org, not Vercel Cron)

`POST /api/cron/digest` enqueues the platform newsletter, per-user activity digests and
workspace-scheduled newsletters. It **only creates rows** in `outbound_messages` and
`email_deliveries`; `/api/cron/deliver` still performs every SMTP send. There remains one
delivery pipeline.

Configure two jobs in cron-job.org, both with header
`Authorization: Bearer $CRON_SECRET` and method `POST`:

| Job | URL | Schedule |
| --- | --- | --- |
| Enqueue | `https://form-o.vercel.app/api/cron/digest` | Every 15 minutes |
| Deliver | `https://form-o.vercel.app/api/cron/deliver` | Every 15 minutes |

Neither job is a Vercel Cron entry; `vercel.json` intentionally keeps only the legacy
maintenance and delivery schedules. The enqueue endpoint is safe at any cadence because
every send is guarded by a per-user/per-local-day dedupe key (`dedupeKey`), and due checks
use the whole 9 AM hour in the recipient's IANA timezone. An hourly tick still reaches
every timezone, including half-hour offsets.

A user receives the newsletter and digest only when all of the following hold:

- `User.newsletterSubscribed` is true (opt-in only; never inferred from interests).
- Their email is not in the global `suppressions` table.
- The current wall-clock hour in `User.timezone` is 09:00–09:59.

The response reports `digestCreated`, `newsletterCreated`, `skipped` and `users`, plus a
`ran`/`enqueued`/`skipped`/`failed` block for workspace schedules. Re-running a tick is a
no-op for users already enqueued that local day.

See [docs/newsletter.md](newsletter.md) for authoring, audience filters and deliverability notes.
