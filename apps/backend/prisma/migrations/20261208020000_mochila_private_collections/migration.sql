CREATE TABLE "material_collections" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "material_collections_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "material_collections_name_nonempty" CHECK (length(btrim("name")) > 0),
  CONSTRAINT "material_collections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "material_collections_id_user_id_key" ON "material_collections"("id", "user_id");
CREATE INDEX "material_collections_user_id_updated_at_idx" ON "material_collections"("user_id", "updated_at");
CREATE TABLE "material_collection_items" (
  "collection_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "material_id" UUID NOT NULL,
  "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "material_collection_items_pkey" PRIMARY KEY ("collection_id", "material_id"),
  CONSTRAINT "material_collection_items_collection_id_user_id_fkey" FOREIGN KEY ("collection_id", "user_id") REFERENCES "material_collections"("id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "material_collection_items_user_id_material_id_fkey" FOREIGN KEY ("user_id", "material_id") REFERENCES "saved_materials"("user_id", "material_id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "material_collection_items_user_id_material_id_idx" ON "material_collection_items"("user_id", "material_id");
