# Stack : TypeScript + GraphQL + PostgreSQL

Le code est généré par une IA (Claude Code), pas écrit par le porteur du projet. Le critère de choix de la stack n'est donc plus la familiarité du porteur (argument résiduel, conservé pour la relecture de conception), mais : **état de l'art, faible risque sur le code généré par IA, testabilité, supervisabilité, déploiement Docker.**

Décision : back-end **TypeScript** (Node), API **GraphQL**, base **PostgreSQL**. Librairies de tête (à confirmer) : Pothos (GraphQL code-first), Prisma (ORM typé), serveur GraphQL Yoga/Apollo, tests Vitest.

## Pourquoi

- **Garde-fou anti-IA = contrat vérifié par le compilateur de bout en bout.** Schéma → types → requêtes DB tous typés et générés (Pothos + Prisma) : l'IA ne peut pas référencer un champ ou une requête inexistante sans casser la compilation. C'est la meilleure chaîne de types end-to-end parmi les candidats.
- **État de l'art GraphQL** : plus gros écosystème, outillage le plus riche.
- **Unification front + back** dans un seul langage (atout en solo : moins de pièces mobiles, types partageables).
- **Boucle de feedback rapide** (Vitest), **PostgreSQL** testable via Testcontainers, supervisable, et l'IA génère de l'excellent Postgres (corpus massif).
- **PostgreSQL plutôt que Neo4j** : le réflexe « c'est un graphe → graph DB » est prématuré. Cypher généré par IA est plus dur à vérifier (augmente le risque IA), ops plus lourdes, over-engineering pour un v1 mono-entité. Postgres encaisse le graphe jusqu'à une complexité large (jointures, CTE récursives). Neo4j ne sera réexaminé que si des traversées multi-sauts dominent un jour.

## Conséquence à surveiller

Le point faible de TypeScript/npm est le **risque supply-chain (slopsquatting / hallucination de packages)** — orthogonal au garde-fou de types. Il est traité par un ADR transverse dédié (gouvernance des dépendances). Le taux d'hallucination de JS est en réalité plus bas que Python, mais l'exposition de npm (micro-dépendances, scripts d'install) est plus grande : la gouvernance automatisée est obligatoire.
