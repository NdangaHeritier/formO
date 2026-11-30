-- Manual rollback for 0010_newsletter_issues. Prisma does not apply this file.
--
-- psql "$DATABASE_URL" -f prisma/migrations/0010_newsletter_issues/rollback.sql

-- Dropping the table also drops its index, FK and updated_at trigger.
DROP TABLE IF EXISTS "newsletter_issues";
DROP TYPE IF EXISTS "newsletter_issue_status";
