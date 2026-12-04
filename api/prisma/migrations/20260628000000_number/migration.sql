-- Capacité : ref_id -> number (renommage, données préservées)
ALTER TABLE "capability" RENAME COLUMN "ref_id" TO "number";
-- Le renommage de colonne ne renomme pas l'index unique : on l'aligne sur schema.prisma.
ALTER INDEX "capability_ref_id_key" RENAME TO "capability_number_key";

-- Application : ajout du numéro fonctionnel (ADR 0011).
-- 1. Colonne d'abord nullable : la table peut déjà contenir des applications.
ALTER TABLE "application" ADD COLUMN "number" TEXT;

-- 2. Numérotation de l'existant : APP + 6 chiffres, par ordre d'identifiant
--    (aucune date de création n'existe ; l'ordre est stable et déterministe).
UPDATE "application" AS a
SET "number" = 'APP' || LPAD(n.rang::TEXT, 6, '0')
FROM (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "id") AS rang
  FROM "application"
) AS n
WHERE a."id" = n."id";

-- 3. Le compteur APP reprend après le dernier numéro attribué (sans jamais reculer).
INSERT INTO "sys_number" ("scope", "next")
SELECT 'APP', COUNT(*) + 1 FROM "application"
ON CONFLICT ("scope") DO UPDATE
SET "next" = GREATEST("sys_number"."next", EXCLUDED."next");

-- 4. Contraintes définitives.
ALTER TABLE "application" ALTER COLUMN "number" SET NOT NULL;
CREATE UNIQUE INDEX "application_number_key" ON "application"("number");
