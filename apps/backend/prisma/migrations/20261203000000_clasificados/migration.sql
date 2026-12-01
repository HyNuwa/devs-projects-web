-- CreateEnum
CREATE TYPE "ClassifiedIntent" AS ENUM ('SELL', 'SEEK_ITEM', 'OFFER_TUTORING', 'SEEK_TUTORING');

-- CreateEnum
CREATE TYPE "ClassifiedContactMethod" AS ENUM ('WHATSAPP', 'TELEGRAM', 'EMAIL');

-- CreateEnum
CREATE TYPE "ClassifiedAvailability" AS ENUM ('ACTIVE', 'PAUSED', 'SOLD');

-- CreateEnum
CREATE TYPE "ClassifiedCategory" AS ENUM ('BOOKS', 'CALCULATORS', 'TECHNOLOGY', 'ELECTRONICS', 'UNIVERSITY', 'OTHER');

-- CreateEnum
CREATE TYPE "ClassifiedPriceMode" AS ENUM ('FIXED', 'OFFERS', 'FREE');

-- AlterEnum
ALTER TYPE "ModerationTargetType" ADD VALUE 'CLASSIFIED';

-- AlterTable
ALTER TABLE "moderation_cases" ADD COLUMN     "classified_id" UUID;

-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "classified_id" UUID;

-- AlterTable
ALTER TABLE "moderation_events" ADD COLUMN     "classified_id" UUID;

-- CreateTable
CREATE TABLE "classified_notices" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "intent" "ClassifiedIntent" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "normalized_description" TEXT NOT NULL,
    "category" "ClassifiedCategory",
    "condition" VARCHAR(80),
    "delivery" VARCHAR(200),
    "price_mode" "ClassifiedPriceMode",
    "price" INTEGER,
    "modality" "EventModality",
    "schedule" VARCHAR(200),
    "contact_method" "ClassifiedContactMethod" NOT NULL,
    "contact_value" VARCHAR(254) NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'PUBLISHED',
    "availability" "ClassifiedAvailability" NOT NULL DEFAULT 'ACTIVE',
    "review_reason" VARCHAR(40),
    "hidden_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "classified_notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classified_subjects" (
    "notice_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,

    CONSTRAINT "classified_subjects_pkey" PRIMARY KEY ("notice_id","subject_id")
);

-- CreateTable
CREATE TABLE "classified_photos" (
    "id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "storage_key" VARCHAR(100) NOT NULL,

    CONSTRAINT "classified_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classified_saves" (
    "notice_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classified_saves_pkey" PRIMARY KEY ("notice_id","user_id")
);

-- CreateIndex
CREATE INDEX "classified_notices_author_id_created_at_idx" ON "classified_notices"("author_id", "created_at");

-- CreateIndex
CREATE INDEX "classified_notices_faculty_id_status_availability_expires_a_idx" ON "classified_notices"("faculty_id", "status", "availability", "expires_at");

-- CreateIndex
CREATE INDEX "classified_subjects_subject_id_idx" ON "classified_subjects"("subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "classified_photos_storage_key_key" ON "classified_photos"("storage_key");

-- CreateIndex
CREATE UNIQUE INDEX "classified_photos_notice_id_position_key" ON "classified_photos"("notice_id", "position");

-- CreateIndex
CREATE INDEX "classified_saves_user_id_idx" ON "classified_saves"("user_id");

-- CreateIndex
CREATE INDEX "moderation_cases_classified_id_idx" ON "moderation_cases"("classified_id");

-- CreateIndex
CREATE UNIQUE INDEX "reports_reporter_id_classified_id_key" ON "reports"("reporter_id", "classified_id");

-- AddForeignKey
ALTER TABLE "classified_notices" ADD CONSTRAINT "classified_notices_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_notices" ADD CONSTRAINT "classified_notices_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_subjects" ADD CONSTRAINT "classified_subjects_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "classified_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_subjects" ADD CONSTRAINT "classified_subjects_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_photos" ADD CONSTRAINT "classified_photos_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "classified_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_saves" ADD CONSTRAINT "classified_saves_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "classified_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classified_saves" ADD CONSTRAINT "classified_saves_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_classified_id_fkey" FOREIGN KEY ("classified_id") REFERENCES "classified_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_classified_id_fkey" FOREIGN KEY ("classified_id") REFERENCES "classified_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "classified_notices" ADD CONSTRAINT "classified_notices_price_check" CHECK ("price" IS NULL OR "price" > 0);
ALTER TABLE "classified_photos" ADD CONSTRAINT "classified_photos_position_check" CHECK ("position" BETWEEN 0 AND 4);

ALTER TABLE "moderation_cases" DROP CONSTRAINT "moderation_cases_exactly_one_target_check";
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id", "event_id", "classified_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
  AND ("target_type" = 'EVENT') = ("event_id" IS NOT NULL)
  AND ("target_type"::text = 'CLASSIFIED') = ("classified_id" IS NOT NULL)
);
ALTER TABLE "reports" DROP CONSTRAINT "reports_exactly_one_target_check";
ALTER TABLE "reports" ADD CONSTRAINT "reports_exactly_one_target_check" CHECK (
  num_nonnulls("material_id", "course_review_id", "exam_experience_id", "event_id", "classified_id") = 1
  AND ("target_type" = 'MATERIAL') = ("material_id" IS NOT NULL)
  AND ("target_type" = 'COURSE_REVIEW') = ("course_review_id" IS NOT NULL)
  AND ("target_type" = 'EXAM_EXPERIENCE') = ("exam_experience_id" IS NOT NULL)
  AND ("target_type" = 'EVENT') = ("event_id" IS NOT NULL)
  AND ("target_type"::text = 'CLASSIFIED') = ("classified_id" IS NOT NULL)
);
ALTER TABLE "moderation_events" ADD CONSTRAINT "moderation_events_classified_target_check" CHECK (
  coalesce("target_type"::text = 'CLASSIFIED', false) = ("classified_id" IS NOT NULL)
  AND ("classified_id" IS NULL OR num_nonnulls("material_id", "course_review_id", "exam_experience_id", "event_id") = 0)
);
CREATE UNIQUE INDEX "moderation_cases_one_open_classified_idx"
ON "moderation_cases"("classified_id", "kind") WHERE "status" = 'OPEN' AND "classified_id" IS NOT NULL;
