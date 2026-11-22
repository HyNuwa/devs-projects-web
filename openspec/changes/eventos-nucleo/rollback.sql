-- Rollback for change eventos-nucleo (migration 20261120000000_eventos_nucleo).
-- Run in one transaction. It aborts when any evento exists, deleted ones included,
-- or when the append-only history already names an evento: it cannot lose either.
-- Casos and reportes of eventos cannot outlive their evento (foreign keys cascade),
-- so none remain once the first check passes. Postgres cannot drop an enum value, so
-- ModerationTargetType is recreated without EVENT and the target CHECKs are restored
-- as the moderation_cases migration wrote them.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "events") THEN
    RAISE EXCEPTION 'Hay eventos.';
  END IF;
  IF EXISTS (SELECT 1 FROM "moderation_events" WHERE "target_type"::text = 'EVENT') THEN
    RAISE EXCEPTION 'El historial ya tiene eventos de moderación sobre eventos.';
  END IF;
END $$;

DROP INDEX IF EXISTS "moderation_cases_one_open_event_idx";
ALTER TABLE "moderation_cases" DROP CONSTRAINT IF EXISTS "moderation_cases_exactly_one_target_check";
ALTER TABLE "moderation_cases" DROP COLUMN IF EXISTS "event_id";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_exactly_one_target_check";
ALTER TABLE "reports" DROP COLUMN IF EXISTS "event_id";
ALTER TABLE "moderation_events" DROP CONSTRAINT IF EXISTS "moderation_events_event_target_check";
ALTER TABLE "moderation_events" DROP COLUMN IF EXISTS "event_id";

DROP TABLE IF EXISTS "event_saves";
DROP TABLE IF EXISTS "event_interests";
DROP TABLE IF EXISTS "event_images";
DROP TABLE IF EXISTS "event_dates";
DROP TABLE IF EXISTS "events";
DROP TYPE IF EXISTS "EventModality";
DROP TYPE IF EXISTS "EventAudience";
DROP TYPE IF EXISTS "EventCategory";

ALTER TYPE "ModerationTargetType" RENAME TO "ModerationTargetType_old";
CREATE TYPE "ModerationTargetType" AS ENUM ('MATERIAL', 'COURSE_REVIEW', 'EXAM_EXPERIENCE');
ALTER TABLE "moderation_cases" ALTER COLUMN "target_type" TYPE "ModerationTargetType" USING "target_type"::text::"ModerationTargetType";
ALTER TABLE "reports" ALTER COLUMN "target_type" TYPE "ModerationTargetType" USING "target_type"::text::"ModerationTargetType";
ALTER TABLE "moderation_events" ALTER COLUMN "target_type" TYPE "ModerationTargetType" USING "target_type"::text::"ModerationTargetType";
DROP TYPE "ModerationTargetType_old";

ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
);
ALTER TABLE "reports" ADD CONSTRAINT "reports_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
);

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261120000000_eventos_nucleo';

COMMIT;
