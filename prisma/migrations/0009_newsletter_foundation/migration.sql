-- Newsletter / digest foundation (0009).
--
-- (A) opt-in product newsletter for all users, (C) per-user local-9am digest,
-- (B) workspace scheduled newsletters. All three enqueue into the existing
-- outbound_messages + email_deliveries pipeline — there is no second queue.
-- The email_deliveries_parent_chk XOR from 0007 is intentionally untouched:
-- every delivery still has exactly one parent (submission or message).

-- 1. Enum types --------------------------------------------------------------
CREATE TYPE "message_kind" AS ENUM ('workspace', 'system');
CREATE TYPE "suppression_reason" AS ENUM ('unsubscribed', 'bounced', 'complained');

-- 2. User opt-in and local-time delivery preferences -------------------------
-- Opt-in only: newsletter_subscribed defaults to false and is never derived
-- from interest/onboarding. Subscribe time is timestamptz for consistency with
-- every other timestamp in this schema.
ALTER TABLE "users"
  ADD COLUMN "newsletter_subscribed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "newsletter_subscribed_at" TIMESTAMPTZ(6),
  ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC';

-- 3. Global suppression list -------------------------------------------------
-- citext makes the unique email case-insensitive, as with contacts (0007).
CREATE TABLE "suppressions" (
  "id" UUID NOT NULL DEFAULT uuidv7(),
  "email" CITEXT NOT NULL,
  "reason" "suppression_reason" NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "suppressions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "suppressions_email_key" UNIQUE ("email")
);

-- 4. Let outbound_messages carry system-sent mail ----------------------------
-- System messages (newsletter/digest) have no owning organization, so
-- organization_id becomes nullable while workspace broadcasts keep theirs.
ALTER TABLE "outbound_messages"
  ALTER COLUMN "organization_id" DROP NOT NULL,
  ADD COLUMN "kind" "message_kind" NOT NULL DEFAULT 'workspace',
  ADD COLUMN "recipient_user_id" UUID,
  ADD COLUMN "dedupe_key" TEXT,
  ADD COLUMN "local_date" TEXT;

ALTER TABLE "outbound_messages"
  ADD CONSTRAINT "outbound_messages_recipient_user_id_fkey"
  FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Stable key prevents a re-driven cron tick from enqueueing a duplicate send.
CREATE UNIQUE INDEX "outbound_messages_dedupe_key_key" ON "outbound_messages" ("dedupe_key");
CREATE INDEX "outbound_messages_kind_status_idx" ON "outbound_messages" ("kind", "status");

-- 5. Workspace recurring newsletter schedules -------------------------------
-- hour/minute are interpreted in the schedule's IANA timezone; the external
-- cron (not Vercel Cron) reads enabled rows with a due next_run_at.
CREATE TABLE "message_schedules" (
  "id" UUID NOT NULL DEFAULT uuidv7(),
  "organization_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "timezone" TEXT NOT NULL DEFAULT 'UTC',
  "hour" INTEGER NOT NULL,
  "minute" INTEGER NOT NULL,
  "template_id" UUID,
  "subject" TEXT NOT NULL,
  "html_body" TEXT NOT NULL,
  "text_body" TEXT,
  "list_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "next_run_at" TIMESTAMPTZ(6),
  "last_run_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "message_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "message_schedules_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "message_schedules_template_id_fkey"
    FOREIGN KEY ("template_id") REFERENCES "email_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "message_schedules_hour_chk" CHECK ("hour" BETWEEN 0 AND 23),
  CONSTRAINT "message_schedules_minute_chk" CHECK ("minute" BETWEEN 0 AND 59)
);

CREATE INDEX "message_schedules_org_enabled_next_idx"
  ON "message_schedules" ("organization_id", "enabled", "next_run_at");

CREATE TRIGGER "trg_message_schedules_updated_at"
  BEFORE UPDATE ON "message_schedules"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
