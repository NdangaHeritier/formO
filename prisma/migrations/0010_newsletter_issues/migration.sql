-- Newsletter Phase 2 (0010).
--
-- Adds platform-authored newsletter issues so a global admin can compose one
-- issue that is delivered to every opted-in user at their own local 9:00 AM.
-- Delivery still goes through outbound_messages + email_deliveries; no new
-- queue is introduced and the submission/message XOR constraint is untouched.

CREATE TYPE "newsletter_issue_status" AS ENUM ('draft', 'scheduled', 'sent', 'canceled');

CREATE TABLE "newsletter_issues" (
  "id" UUID NOT NULL DEFAULT uuidv7(),
  "subject" TEXT NOT NULL,
  "html_body" TEXT NOT NULL,
  "text_body" TEXT,
  "audience_filter" JSONB,
  "publish_at" TIMESTAMPTZ(6) NOT NULL,
  "status" "newsletter_issue_status" NOT NULL DEFAULT 'scheduled',
  "created_by_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "newsletter_issues_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "newsletter_issues_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "newsletter_issues_status_publish_idx"
  ON "newsletter_issues" ("status", "publish_at");

CREATE TRIGGER "trg_newsletter_issues_updated_at"
  BEFORE UPDATE ON "newsletter_issues"
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
