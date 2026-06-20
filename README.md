# Référentiel d'Architecture d'Entreprise

Outil pour enregistrer l'ensemble des informations du SI (applications, processus, chaînes de valeur, interfaces, capacités…). Premier périmètre : le **catalogue des applications**.

## Documentation

- [`METHOD.md`](./METHOD.md) — la méthode de développement (boucle, tests, gouvernance, recette).
- [`CONTEXT.md`](./CONTEXT.md) — le glossaire (langage du domaine).
- [`docs/slices/`](./docs/slices/) — le périmètre de chaque tranche livrée.
- [`docs/adr/`](./docs/adr/) — les décisions d'architecture (ADR).

## Stack

Monorepo pnpm · TypeScript · GraphQL (Pothos) · Prisma · PostgreSQL · React-Admin · Vitest + Testcontainers.

## Structure

```
api/    back-end GraphQL (architecture hexagonale)
web/    IHM React-Admin
packages/  code partagé (types…)
tools/  outillage (gate de dépendances…)
```

## Prérequis

- Node ≥ 24, pnpm 11 (`npm i -g pnpm`)
- Docker Desktop (recette + tests d'intégration)
