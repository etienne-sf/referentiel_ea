-- Contrôles de la migration 20260628000000_number (ADR 0016).
-- Chaque requête doit renvoyer 0 ligne.

-- Aucune application sans numéro
SELECT "id" FROM "application" WHERE "number" IS NULL OR "number" = '';

-- Numéros d'application au format APP + 6 chiffres
SELECT "id", "number" FROM "application" WHERE "number" !~ '^APP[0-9]{6}$';

-- Aucun doublon de numéro d'application
SELECT "number" FROM "application" GROUP BY "number" HAVING COUNT(*) > 1;

-- Le compteur APP est au-delà du plus grand numéro attribué (sinon : collision à la prochaine création)
SELECT s."next"
FROM "sys_number" AS s
WHERE s."scope" = 'APP'
  AND s."next" <= (SELECT COALESCE(MAX(SUBSTRING("number" FROM 4)::INTEGER), 0) FROM "application");

-- Compteur APP présent dès qu'il existe des applications
SELECT 1 WHERE EXISTS (SELECT 1 FROM "application")
  AND NOT EXISTS (SELECT 1 FROM "sys_number" WHERE "scope" = 'APP');

-- Aucune capacité sans numéro (renommage ref_id -> number sans perte)
SELECT "sys_id" FROM "capability" WHERE "number" IS NULL OR "number" = '';
