-- Capacité : ref_id -> number (renommage, données préservées)
ALTER TABLE "capability" RENAME COLUMN "ref_id" TO "number";

-- Application : ajout du numéro fonctionnel (ADR 0011)
ALTER TABLE "application" ADD COLUMN "number" TEXT NOT NULL;
CREATE UNIQUE INDEX "application_number_key" ON "application"("number");
