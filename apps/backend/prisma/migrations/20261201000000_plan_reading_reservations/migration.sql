CREATE TABLE "plan_reading_reservations" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_reading_reservations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "plan_reading_reservations_created_at_idx" ON "plan_reading_reservations"("created_at");
