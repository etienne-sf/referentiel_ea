# Stratégie de test

Le code est généré par une IA et le porteur ne relit pas l'implémentation. **Les tests sont donc sa surface de supervision** : ils doivent se lire comme des **spécifications de comportement en langage métier** (français, vocabulaire de `CONTEXT.md`), pour qu'on puisse auditer l'intention du système sans lire le code.

On suit la skill `tdd` : test par le **comportement via l'interface publique**, style intégration, **tranches verticales** (un test → une implémentation), pas de mock de collaborateurs internes, pas de vérification en interrogeant la base directement (on assert via l'interface).

## Deux niveaux

1. **Domaine + cas d'usage** — nombreux, rapides, déterministes. Repository **en mémoire** (adapter légitime du port, pas un mock interne). Couvre les règles métier (obligatoires, listes fermées, cardinalités…). C'est le gros du volume et la principale surface de specs.
2. **Intégration via l'API GraphQL contre un vrai PostgreSQL (Testcontainers)** — moins nombreux, exercent toute la pile (resolver → cas d'usage → Prisma → SQL → Postgres), assertions **à travers l'API**. **Non négociable** : c'est ce niveau qui attrape les bugs de code IA dans la couche persistance (requêtes subtilement fausses qui compilent). On teste l'**interface publique réelle**.

Pas de tests isolés de l'adapter Prisma au début (éviter la redondance) ; on ajoutera des tests plus fins si nécessaire.

## Exigence

Tout test est nommé et rédigé comme une spec lisible par un non-développeur du domaine. Un test illisible est un défaut, même s'il passe.
