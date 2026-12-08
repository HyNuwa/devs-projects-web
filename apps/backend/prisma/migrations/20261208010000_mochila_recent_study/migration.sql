CREATE TABLE "material_study_history" (
  "user_id" UUID NOT NULL,
  "material_id" UUID NOT NULL,
  "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "material_study_history_pkey" PRIMARY KEY ("user_id", "material_id"),
  CONSTRAINT "material_study_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "material_study_history_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "materials"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "material_study_history_user_id_opened_at_idx" ON "material_study_history"("user_id", "opened_at");
CREATE INDEX "material_study_history_material_id_idx" ON "material_study_history"("material_id");

CREATE FUNCTION remove_material_study_history() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_deleted OR NEW.publication_status = 'REMOVED' THEN
    DELETE FROM material_study_history WHERE material_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER material_study_history_cleanup
AFTER UPDATE OF is_deleted, publication_status ON "materials"
FOR EACH ROW EXECUTE FUNCTION remove_material_study_history();
