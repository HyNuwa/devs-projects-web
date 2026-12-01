-- Eventos núcleo (openspec/changes/eventos-nucleo): eventos with their fechas, flyers,
-- Me interesa and guardados, and EVENT as one more moderation target. Additive only:
-- no existing row changes. Rollback: openspec/changes/eventos-nucleo/rollback.sql.

-- 1. Types
CREATE TYPE "EventCategory" AS ENUM ('COMPETITION', 'WORKSHOP', 'TALK', 'INSTITUTIONAL', 'STUDENT_CENTER', 'SPORTS_CULTURE', 'GROUP_TUTORING');
CREATE TYPE "EventAudience" AS ENUM ('FACULTY', 'UNIVERSITY', 'OPEN');
CREATE TYPE "EventModality" AS ENUM ('IN_PERSON', 'VIRTUAL', 'HYBRID');
ALTER TYPE "ModerationTargetType" ADD VALUE 'EVENT';

-- 2. Tables
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "category" "EventCategory" NOT NULL,
    "audience" "EventAudience" NOT NULL,
    "modality" "EventModality" NOT NULL,
    "place" VARCHAR(200),
    "online_url" VARCHAR(500),
    "registration_url" VARCHAR(500),
    "capacity" INTEGER,
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "price_note" VARCHAR(80),
    "status" "PublicationStatus" NOT NULL DEFAULT 'PUBLISHED',
    "review_reason" VARCHAR(40),
    "hidden_at" TIMESTAMP(3),
    "normalized_title" VARCHAR(120) NOT NULL,
    "interest_count" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "event_dates" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3),

    CONSTRAINT "event_dates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "event_images" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "path" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_images_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "event_interests" (
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_interests_pkey" PRIMARY KEY ("event_id", "user_id")
);

CREATE TABLE "event_saves" (
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_saves_pkey" PRIMARY KEY ("event_id", "user_id")
);

ALTER TABLE "moderation_cases" ADD COLUMN "event_id" UUID;
ALTER TABLE "reports" ADD COLUMN "event_id" UUID;
-- No foreign key, like the other history target ids: the history survives deletion.
ALTER TABLE "moderation_events" ADD COLUMN "event_id" UUID;

-- 3. Indexes
CREATE INDEX "events_author_id_created_at_idx" ON "events"("author_id", "created_at");
CREATE INDEX "events_faculty_id_idx" ON "events"("faculty_id");
CREATE INDEX "events_status_deleted_at_idx" ON "events"("status", "deleted_at");
CREATE INDEX "event_dates_starts_at_idx" ON "event_dates"("starts_at");
CREATE INDEX "event_dates_event_id_idx" ON "event_dates"("event_id");
CREATE UNIQUE INDEX "event_images_event_id_position_key" ON "event_images"("event_id", "position");
CREATE INDEX "event_interests_user_id_created_at_idx" ON "event_interests"("user_id", "created_at");
CREATE INDEX "event_saves_user_id_created_at_idx" ON "event_saves"("user_id", "created_at");
CREATE INDEX "moderation_cases_event_id_idx" ON "moderation_cases"("event_id");
CREATE UNIQUE INDEX "reports_reporter_id_event_id_key" ON "reports"("reporter_id", "event_id");

-- 4. Foreign keys
ALTER TABLE "events" ADD CONSTRAINT "events_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "events" ADD CONSTRAINT "events_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "event_dates" ADD CONSTRAINT "event_dates_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_interests" ADD CONSTRAINT "event_interests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_interests" ADD CONSTRAINT "event_interests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_saves" ADD CONSTRAINT "event_saves_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_saves" ADD CONSTRAINT "event_saves_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reports" ADD CONSTRAINT "reports_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Integrity Prisma cannot express
-- 'EVENT' is compared as text: Postgres refuses a new enum value as a literal inside
-- the transaction that adds it, and Prisma applies this file in one transaction.
ALTER TABLE "events" ADD CONSTRAINT "events_capacity_check" CHECK ("capacity" IS NULL OR "capacity" > 0);
ALTER TABLE "events" ADD CONSTRAINT "events_interest_count_check" CHECK ("interest_count" >= 0);
ALTER TABLE "event_dates" ADD CONSTRAINT "event_dates_ends_after_start_check" CHECK ("ends_at" IS NULL OR "ends_at" > "starts_at");
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_position_check" CHECK ("position" BETWEEN 0 AND 2);

ALTER TABLE "moderation_cases" DROP CONSTRAINT "moderation_cases_exactly_one_target_check";
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id", "event_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
  AND ("target_type"::text = 'EVENT') = ("event_id" IS NOT NULL)
);
ALTER TABLE "reports" DROP CONSTRAINT "reports_exactly_one_target_check";
ALTER TABLE "reports" ADD CONSTRAINT "reports_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id", "event_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
  AND ("target_type"::text = 'EVENT') = ("event_id" IS NOT NULL)
);

-- Most history rows have no target, so only the new column is tied: event_id is set
-- exactly when target_type is EVENT, and then no other target id is.
ALTER TABLE "moderation_events" ADD CONSTRAINT "moderation_events_event_target_check" CHECK (
  coalesce("target_type"::text = 'EVENT', false) = ("event_id" IS NOT NULL)
  AND ("event_id" IS NULL OR num_nonnulls("material_id", "course_review_id", "exam_experience_id") = 0)
);

-- One open caso per evento and kind.
CREATE UNIQUE INDEX "moderation_cases_one_open_event_idx" ON "moderation_cases"("event_id", "kind") WHERE "status" = 'OPEN' AND "event_id" IS NOT NULL;
