CREATE TABLE "publication_tags" (
    "id" SERIAL PRIMARY KEY,
    "event_id" UUID REFERENCES "events" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "notice_id" UUID REFERENCES "classified_notices" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "key" TEXT NOT NULL,
    "label" VARCHAR(30) NOT NULL,
    "position" INTEGER NOT NULL,
    CHECK (num_nonnulls("event_id", "notice_id") = 1),
    CHECK ("position" BETWEEN 0 AND 4)
);

CREATE UNIQUE INDEX "publication_tags_event_id_key_key" ON "publication_tags" ("event_id", "key");
CREATE UNIQUE INDEX "publication_tags_notice_id_key_key" ON "publication_tags" ("notice_id", "key");
CREATE UNIQUE INDEX "publication_tags_event_id_position_key" ON "publication_tags" ("event_id", "position");
CREATE UNIQUE INDEX "publication_tags_notice_id_position_key" ON "publication_tags" ("notice_id", "position");
CREATE INDEX "publication_tags_key_idx" ON "publication_tags" ("key");
