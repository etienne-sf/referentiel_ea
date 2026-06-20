# Tests d'IHM : Playwright E2E sur pile éphémère

L'IHM (React-Admin) est testée par des tests **end-to-end Playwright** exécutés dans un **vrai navigateur** contre une **pile dockerisée éphémère** : `docker-compose.e2e.yml` (base PostgreSQL en `tmpfs` → état frais et déterministe, ports isolés 8090/4010), démarrée et détruite (`down -v`) par le `globalSetup`/`globalTeardown` de Playwright.

## Pourquoi E2E plutôt que des tests de composants (jsdom)

Les anomalies réellement rencontrées (titre affiché, menu escamotable, pagination qui limite les lignes, rendu des accents) sont des comportements **navigateur réel + pile complète**. jsdom n'a pas de vrai layout/CSS et raterait précisément ces cas. Les tests E2E les attrapent, et **servent aussi de vérification visuelle pour l'IA** (le code IHM n'est plus modifié à l'aveugle). Des tests de composants (Vitest + Testing Library) pourront compléter plus tard pour la logique de formulaire rapide.

## Conséquences

- Chaque run reconstruit et démarre la pile (~1,5 min). Optimiser les Dockerfiles (copie ciblée) est une amélioration future ; à intégrer à la CI.
- Pile éphémère = déterministe ; les tests peuvent semer des données via l'API (port 4010) sans polluer la recette (8080/4000).
- Complète la stratégie de test (ADR 0007) : domaine/cas d'usage (mémoire), intégration API (Testcontainers), **IHM (Playwright E2E)**.
