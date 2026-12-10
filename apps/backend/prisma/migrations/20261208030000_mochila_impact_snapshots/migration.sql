CREATE TABLE "material_impact_snapshots" (
  "user_id" UUID NOT NULL,
  "material_id" UUID NOT NULL,
  "helpful_count" INTEGER NOT NULL,
  "last_viewed_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "material_impact_snapshots_pkey" PRIMARY KEY ("user_id", "material_id"),
  CONSTRAINT "material_impact_snapshots_count_nonnegative" CHECK ("helpful_count" >= 0),
  CONSTRAINT "material_impact_snapshots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "material_impact_snapshots_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "materials"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "material_impact_snapshots_material_id_idx" ON "material_impact_snapshots"("material_id");
