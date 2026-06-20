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
5. **Déploiement en recette** sur le Docker local du porteur → URL.
6. **PR** vers `main` ; la CI exécute typecheck, lint, les 2 niveaux de tests, Socket/OSV, gate dépendances.
7. **Validation du porteur** : tests (specs) + diff dépendances + **test manuel en recette** → **merge**.

## Tests (ADR 0007, 0009)

- **Niveau 1** — domaine + cas d'usage, rapides, repository **en mémoire**. Gros du volume, règles métier.
- **Niveau 2** — intégration via l'**API GraphQL** contre un **vrai PostgreSQL** (Testcontainers), assertions à travers l'API. Non négociable : attrape les bugs IA de la persistance.
- **Niveau 3 — IHM** : tests **E2E Playwright** (vrai navigateur) contre une **pile dockerisée éphémère** (`docker-compose.e2e.yml`, base en tmpfs). Attrape les comportements navigateur + pile complète (rendu, navigation, pagination) et sert de vérification visuelle.

## Dépendances (ADR 0004)

Hook `PreToolUse` **bloquant** interceptant `pnpm add` : le package doit exister, avoir **≥ 15 jours** (cooldown), des téléchargements/dépôt/mainteneurs crédibles. Renforts : `--ignore-scripts`, lockfile, `minimumReleaseAge`, Socket.dev + OSV-Scanner en CI, Renovate avec cooldown.

## Recette (ADR 0008)

App dockerisée déployée par l'IA sur le Docker local du porteur. **Données persistées** pour tester les **migrations** sur données accumulées (migrations forward-only `prisma migrate deploy`, **backup du volume avant migration**). Pas d'environnement hébergé public tant que l'authentification n'est pas livrée.

## Git

GitHub, **une branche par tranche → PR vers `main`**, **Conventional Commits**, merge par le porteur.
