# Backlog — Référentiel d'Architecture d'Entreprise

L'**itinéraire de réalisation** : la liste priorisée des items qui couvrent, **morceau par morceau**, le périmètre décrit dans [`vision-cible.md`](./vision-cible.md).

Chaque item indique **ce qu'il livre** du périmètre (références **A1…A9** / **B1…B13** de la vision cible) et sa **valeur**.

> Statuts : ✅ Fait · 🎯 Suivant · ⏳ Plus tard

## ✅ Faits

| Item                                                                                                    | Livre (périmètre)         | Valeur                                |
| ------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------- |
| **Catalogue des applications** (créer / lister / consulter / éditer ; décommissionnement via le statut) | A4 (Application)          | quick win, fondation du graphe        |
| **Intégration continue** (GitHub Actions : qualité, tests, e2e, audit)                                  | transverse (qualité auto) | garde-fous automatiques sur chaque PR |
| **Pas de suppression physique** (`docs/adr/0010` : barre Save-only, garde-fou E2E)                      | B5 (gouvernance)          | historique préservé                   |
| **Documentation utilisateur** (démarrage : catalogue)                                                   | B12 (documentation)       | usage tracé, complété à chaque slice  |

## 🎯 Suivant

| Item                                                                                                                                                                                                                                                                                                                                                            | Livre (périmètre)                | Valeur                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Capacités métier** (carte des capacités) + lien application ↔ capacité, et **sujets associés**                                                                                                                                                                                                                                                                | A1 (capacités) ; A4 (couverture) | **couverture & écarts** du parc applicatif (objectif annoncé)                                                        |
| **SBOM & veille de sécurité continue** : SBOM (CycloneDX) produit à chaque build et **attaché à chaque version livrée** ; analyse **planifiée** (quotidienne) des SBOM de `main` **et des versions déjà livrées** (potentiellement en production) contre les bases d’advisories ; alerte + procédure de correctif (exception de sécurité au cooldown, ADR 0004) | transverse (sécurité) ; B6/A9    | une vulnérabilité publiée après livraison est détectée sur les versions en service, pas seulement sur la PR suivante |

## ⏳ Plus tard

| Item                                                                                                              | Livre (périmètre)           | Valeur                                                                                                |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Interfaces / flux** entre applications _(reporté)_                                                              | A4 (Interfaces) ; amorce B2 | 1ʳᵉ cartographie applicative                                                                          |
| **Objets métier** _(reporté)_                                                                                     | A2 (objets métier)          | socle du contenu des flux & des contrats d'interface                                                  |
| **Acteurs & organisation**                                                                                        | A2                          | **agrégation** des responsables (objectif annoncé)                                                    |
| **Processus / chaînes de valeur**                                                                                 | A2 ; A1                     | complète la couche métier                                                                             |
| **Authentification / habilitations (RBAC)**                                                                       | B6                          | accès différenciés (après plusieurs domaines — décision prise)                                        |
| **Technique & déploiements**                                                                                      | A6                          | couche technique du graphe                                                                            |
| **Données / information**                                                                                         | A5                          | objets de données, master data, lineage                                                               |
| **Projets & roadmap**                                                                                             | A7                          | trajectoires AS-IS / TO-BE                                                                            |
| **Coûts / TCO**                                                                                                   | A8                          | rationalisation du parc                                                                               |
| **Sécurité / risque / conformité**                                                                                | A9                          | GRC                                                                                                   |
| **Visualisations, heatmaps, analyse d'impact, import/export, dashboards**                                         | B2, B3, B7, B9              | exploitation du graphe                                                                                |
| **Traduction française (i18n)**                                                                                   | B13                         | confort d'usage                                                                                       |
| **Filtres enregistrés** (socle des listes) : nommer et réenregistrer un jeu de critères, le rappeler, le partager | B9 (exploitation) ; socle   | vues de travail récurrentes sans ressaisie (les critères sont déjà une donnée sérialisable, ADR 0013) |

## Dette technique

| Item                                                                                                          | Concerne         | Pourquoi                                                                        |
| ------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------- |
| Mettre **Application** aux conventions (`docs/adr/0011` : `sys_id`, `number`, colonnes `sys_*`, noms anglais) | A4 (Application) | cohérence ServiceNow / anglais (Application a été faite en français au slice 1) |

## Principes de séquencement

- **Le graphe avant les vues** : d'abord les entités et relations, puis les cartographies / heatmaps qui les exploitent.
- **Chaque relation débloque une analyse** : capacités → couverture/écarts ; interfaces → carto applicative ; projets → roadmap/impact.
- **Chaque slice met à jour** : les tests (specs), `CONTEXT.md` / ADR, et `docs/utilisateur/` (Definition of Done, `docs/adr/0008`).
- L'**IHM dédiée** (visualisations de graphe) attendra une cible stable (`docs/adr/0005`).
