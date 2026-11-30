-- Manual rollback for 0009_newsletter_foundation. Prisma does not apply this file.
-- ONLY run while no cron or application instance is writing messages, and only
-- after removing every system-sent message (see the organization_id warning below).
--
-- psql "$DATABASE_URL" -f prisma/migrations/0009_newsletter_foundation/rollback.sql

-- Dropping the table also drops its indexes, CHECKs, FKs and updated_at trigger.
DROP TABLE IF EXISTS "message_schedules";

DROP INDEX IF EXISTS "outbound_messages_kind_status_idx";
DROP INDEX IF EXISTS "outbound_messages_dedupe_key_key";

ALTER TABLE "outbound_messages" DROP CONSTRAINT IF EXISTS "outbound_messages_recipient_user_id_fkey";
ALTER TABLE "outbound_messages" DROP COLUMN IF EXISTS "local_date";
ALTER TABLE "outbound_messages" DROP COLUMN IF EXISTS "dedupe_key";
ALTER TABLE "outbound_messages" DROP COLUMN IF EXISTS "recipient_user_id";
ALTER TABLE "outbound_messages" DROP COLUMN IF EXISTS "kind";

-- WARNING: this will FAIL while any row has organization_id IS NULL (i.e. any
-- newsletter/digest/system message). Delete or reassign those rows first —
-- do not backfill them with an arbitrary organization just to satisfy the NOT NULL.
ALTER TABLE "outbound_messages" ALTER COLUMN "organization_id" SET NOT NULL;

DROP TABLE IF EXISTS "suppressions";
DROP TYPE IF EXISTS "message_kind";
DROP TYPE IF EXISTS "suppression_reason";

ALTER TABLE "users" DROP COLUMN IF EXISTS "timezone";
ALTER TABLE "users" DROP COLUMN IF EXISTS "newsletter_subscribed_at";
ALTER TABLE "users" DROP COLUMN IF EXISTS "newsletter_subscribed";
