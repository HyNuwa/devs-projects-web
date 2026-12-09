CREATE TABLE "mochila_visits" (
  "user_id" UUID NOT NULL,
  "last_viewed_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "mochila_visits_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "mochila_visits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
