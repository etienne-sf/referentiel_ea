# Méthode de développement

Ce projet est construit par une **IA (Claude Code)** sous la **supervision** d'un porteur qui ne relit pas l'implémentation. La méthode est conçue pour que la qualité ne dépende pas de cette relecture, mais de garde-fous automatiques et de surfaces de contrôle que le porteur _peut_ juger.

Ce document est le mode d'emploi ; les décisions de fond sont dans `docs/adr/` et le vocabulaire dans `CONTEXT.md`.

## Principes

1. **Avancer par tranches (slices) de valeur.** Un sujet énorme (le référentiel d'EA complet) se construit une capacité à la fois. Slice 1 : le catalogue des applications (`docs/slices/01-catalogue-applications.md`).
2. **Le domaine d'abord.** On modélise le vocabulaire (`CONTEXT.md`) et on tranche les décisions structurantes (ADR) _avant_ d'écrire le code. On grille les ambiguïtés (skill `grilling`) et on sharpen la langue (skill `domain-modeling`).
3. **Les tests sont la surface de supervision.** Le porteur ne relit pas le JS ; il relit des **tests écrits comme des specs de comportement en langage métier**. Un test illisible est un défaut.
4. **Le back-end fait autorité.** Toute règle de validation vit côté serveur ; l'IHM n'offre que des aides à la saisie (ADR 0006).
5. **Garde-fous automatiques contre le code IA.** Chaîne de types compilée de bout en bout (ADR 0003) ; gouvernance des dépendances anti-slopsquatting imposée par le harnais (ADR 0004).

## Stack (ADR 0003, 0005, 0006)

- **Monorepo** pnpm : `api/` (GraphQL, hexagonal) + `web/` (React-Admin) + types partagés.
- **TypeScript**, API **GraphQL** (Pothos), ORM **Prisma**, base **PostgreSQL**, tests **Vitest** + **Testcontainers**.
- Back-end **hexagonal léger** : `domain/` (entités, value objects, règles, ports) → `application/` (cas d'usage) → `adapters/` (GraphQL entrant, Prisma sortant) → `infrastructure/`.

## La boucle, par tranche (ADR 0008)

1. **Cadrage** : l'IA propose l'interface publique + les comportements à tester (langage métier) → le porteur valide **avant code**.
2. **TDD vertical** (skill `tdd`) : red → green → refactor, **un comportement à la fois**. Tests par l'interface publique, pas de mock interne.
3. **Docs au fil de l'eau** : `CONTEXT.md`, ADR **et documentation utilisateur** (`docs/utilisateur/`) mis à jour dans la tranche.
4. **Auto-revue** : `/code-review` + corrections.
5. **Déploiement en recette** : `pnpm recette:pr <n>` (ADR 0016) → pile dédiée à la PR, montée de version vérifiée, URL + rapport en commentaire de la PR.
6. **PR** vers `main` ; la CI exécute typecheck, lint, les 2 niveaux de tests, Socket/OSV, gate dépendances.
7. **Validation du porteur** : tests (specs) + diff dépendances + **test manuel en recette** → **merge**.

## Tests (ADR 0007, 0009)

- **Niveau 1** — domaine + cas d'usage, rapides, repository **en mémoire**. Gros du volume, règles métier.
- **Niveau 2** — intégration via l'**API GraphQL** contre un **vrai PostgreSQL** (Testcontainers), assertions à travers l'API. Non négociable : attrape les bugs IA de la persistance.
- **Niveau 3 — IHM** : tests **E2E Playwright** (vrai navigateur) contre une **pile dockerisée éphémère** (`docker-compose.e2e.yml`, base en tmpfs). Attrape les comportements navigateur + pile complète (rendu, navigation, pagination) et sert de vérification visuelle.

## Dépendances (ADR 0004)

Hook `PreToolUse` **bloquant** interceptant `pnpm add` : le package doit exister, avoir **≥ 15 jours** (cooldown), des téléchargements/dépôt/mainteneurs crédibles. Renforts : `--ignore-scripts`, lockfile, `minimumReleaseAge`, Socket.dev + OSV-Scanner en CI, Renovate avec cooldown.

## Recette (ADR 0008, 0016)

Chaque PR est recettée sur **sa propre pile Docker**, démarrée depuis une **copie** du corpus de recette — une **chaîne de snapshots** historisés dans `.recette/` (jamais versionné). Pas d'environnement hébergé public tant que l'authentification n'est pas livrée.

| Commande                                                        | Rôle                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm recette:pr <n>`                                           | déploie / met à jour la recette de la PR : migrations vérifiées **avant** le seed (deploy, status, dérive de schéma, aucune perte de lignes, `api/prisma/verify/<migration>.sql`), URL, rapport publié sur la PR et **statut de commit `recette`** (garde-fou de merge, ADR 0016). Cumulatif par défaut ; `--reset` repart du snapshot de départ. |
| `pnpm recette:close <n>`                                        | clôture **manuelle** (normalement inutile, voir `recette:sync`) : PR **mergée** → sa base devient le snapshot suivant (garde-fous : fast-forward, migrations identiques au commit de merge) ; sinon `--discard`. Détruit la pile.                                                                                                                 |
| `pnpm recette:pr main`                                          | base à jour de `main` (aussi utilisable comme **démo**) ; `recette:close main --promote` si une promotion de PR a été refusée.                                                                                                                                                                                                                    |
| `pnpm recette:sync`                                             | **automatique** (lancé en tête de `recette:pr`, `status`, `list`) : promeut les PR mergées, détruit les piles des PR fermées, et signale une **tête périmée** (PR mergée sans recette qui touche aux migrations : `recette:pr` refuse alors de démarrer).                                                                                         |
| `pnpm recette:status` / `recette:list`                          | piles en cours / chaîne de snapshots.                                                                                                                                                                                                                                                                                                             |
| `pnpm recette:use <id>` / `recette:keep <id>` / `recette:prune` | retour arrière, jalon, purge (10 derniers + jalons ; manifestes conservés).                                                                                                                                                                                                                                                                       |

Toute migration qui transforme des données **devrait** fournir `api/prisma/verify/<nom>.sql` : requêtes qui doivent renvoyer 0 ligne (le sens métier de la migration). Le corpus est **public** : aucune donnée réelle.

## Git

GitHub, **une branche par tranche → PR vers `main`**, **Conventional Commits**, merge par le porteur.
