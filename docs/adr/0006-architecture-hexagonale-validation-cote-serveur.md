# Architecture : monorepo, back-end hexagonal, validation faisant autorité côté serveur

## Monorepo

Un seul dépôt (pnpm workspaces) : `api/` (back GraphQL) + `web/` (React-Admin) + package partagé pour les types. Cible = une seule application globale ; on ne séparera en plusieurs dépôts que si l'application grossit énormément.

## Back-end hexagonal (léger)

Le back-end suit une architecture **hexagonale (ports & adapters)**, volontairement légère (pas de CQRS, pas d'event sourcing). Découpage du package `api/` :

- `domain/` — entités, value objects (Statut, Criticité, Nombre d'utilisateurs = listes fermées), **règles de validation**, et **ports** (ex. `ApplicationRepository`). Aucune dépendance à GraphQL ou Prisma → testable en isolation.
- `application/` — cas d'usage orchestrant domaine + ports.
- `adapters/inbound/graphql/` — schéma Pothos + resolvers fins (aucune logique métier).
- `adapters/outbound/persistence/` — implémentation Prisma des ports.
- `infrastructure/` — bootstrap, config, câblage.

Bénéfices retenus : patron **uniforme** réappliqué à l'identique par l'IA à chaque entité (moins de variance du code généré), domaine **testable sans la machinerie**, structure stable pour la croissance vers le graphe. Risque assumé et borné : l'hexagonal ne doit pas dégénérer en cérémonie — il reste minimal.

## Règle de conception : validation faisant autorité côté serveur

**Les règles de l'IHM sont exclusivement des aides à la saisie et du confort ; elles ne sont en aucun cas les règles de validation des données. Le back-end est le seul dépositaire des règles de validation.**

Conséquences :

- Toute validation métier (champs obligatoires, appartenance aux listes fermées, cardinalités des responsabilités…) est implémentée et **fait foi** dans le `domain/` du back-end.
- Les validations de React-Admin sont de pures aides UX ; l'API GraphQL **re-valide systématiquement** et reste la source de vérité. Les erreurs renvoyées par l'API doivent remonter proprement dans l'IHM.
- Aucune règle métier ne doit exister _uniquement_ côté front.
