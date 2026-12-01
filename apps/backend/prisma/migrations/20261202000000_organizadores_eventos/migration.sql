CREATE TYPE "OrganizationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'REVOKED');

CREATE TABLE "organizations" (
  "id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "faculty_id" UUID NOT NULL,
  "responsible_id" UUID NOT NULL,
  "contact" VARCHAR(320) NOT NULL,
  "status" "OrganizationStatus" NOT NULL DEFAULT 'PENDING',
  "reason" VARCHAR(1000),
  "decided_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "organizations_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "organizations_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "organization_members" (
  "organization_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_members_pkey" PRIMARY KEY ("organization_id", "user_id"),
  CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "organization_follows" (
  "organization_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_follows_pkey" PRIMARY KEY ("organization_id", "user_id"),
  CONSTRAINT "organization_follows_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "organization_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "organizations_responsible_id_created_at_idx" ON "organizations"("responsible_id", "created_at");
CREATE INDEX "organizations_faculty_id_status_idx" ON "organizations"("faculty_id", "status");
CREATE INDEX "organizations_status_created_at_idx" ON "organizations"("status", "created_at");
CREATE INDEX "organization_members_user_id_organization_id_idx" ON "organization_members"("user_id", "organization_id");
CREATE INDEX "organization_follows_user_id_organization_id_idx" ON "organization_follows"("user_id", "organization_id");

ALTER TABLE "events" ADD COLUMN "organization_id" UUID,
  ADD CONSTRAINT "events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "events_organization_id_idx" ON "events"("organization_id");

ALTER TYPE "PointReason" ADD VALUE 'EVENT_PUBLISHED';
ALTER TYPE "PointReason" ADD VALUE 'EVENT_POPULAR';

ALTER TYPE "ModerationEventAction" ADD VALUE 'ORGANIZATION_APPROVED';
ALTER TYPE "ModerationEventAction" ADD VALUE 'ORGANIZATION_REJECTED';
ALTER TYPE "ModerationEventAction" ADD VALUE 'ORGANIZATION_REVOKED';
ALTER TYPE "ModerationEventAction" ADD VALUE 'ORGANIZATION_MEMBER_REMOVED';
ALTER TABLE "moderation_events" ADD COLUMN "organization_id" UUID,
  ADD CONSTRAINT "moderation_events_organization_target_check" CHECK (
    ("action"::text IN ('ORGANIZATION_APPROVED', 'ORGANIZATION_REJECTED', 'ORGANIZATION_REVOKED', 'ORGANIZATION_MEMBER_REMOVED')) = ("organization_id" IS NOT NULL)
    AND ("organization_id" IS NULL OR "target_type" IS NULL)
  );

INSERT INTO "badges" ("id", "slug", "name", "description", "image_url", "rarity", "sort_order")
VALUES (gen_random_uuid(), 'anfitrion', 'Anfitrión', 'Un evento tuyo llegó a 20 interesados.', '/assets/insignias/gema/anfitrion.svg', 'RARA', 19);
