-- Numéro de version (sys_mod_count) sur l'application (ADR 0011) ; 0 pour l'existant.
ALTER TABLE "application" ADD COLUMN "sys_mod_count" INTEGER NOT NULL DEFAULT 0;
