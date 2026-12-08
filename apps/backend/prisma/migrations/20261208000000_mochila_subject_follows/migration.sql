CREATE TABLE "subject_follows" (
  "user_id" UUID NOT NULL,
  "subject_id" UUID NOT NULL,
  "followed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subject_follows_pkey" PRIMARY KEY ("user_id", "subject_id"),
  CONSTRAINT "subject_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "subject_follows_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "subject_follows_user_id_followed_at_idx" ON "subject_follows"("user_id", "followed_at");
CREATE INDEX "subject_follows_subject_id_idx" ON "subject_follows"("subject_id");
