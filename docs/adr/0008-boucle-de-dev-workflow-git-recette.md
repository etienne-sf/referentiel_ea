# Boucle de dev, workflow Git & environnement de recette

Le code est généré par une IA ; le porteur supervise sans relire l'implémentation. La boucle place sa supervision sur ce qu'il peut juger : les comportements (tests-specs), les dépendances, et l'application réelle.

## Boucle par tranche (= une capacité cohérente)

1. **Cadrage** (skill `tdd`) : l'IA propose l'interface publique et la liste des comportements à tester, en langage métier. Le porteur **valide avant tout code**.
2. **TDD vertical** : red → green → refactor, **un comportement à la fois**.
3. **Docs au fil de l'eau** : `CONTEXT.md` et ADR mis à jour dans la même tranche.
4. **Auto-revue** : l'IA passe `/code-review` et corrige avant de solliciter le porteur.
5. **Déploiement en recette** : l'IA déploie la tranche sur le **Docker local du porteur** et fournit l'URL.
6. **PR + CI** : typecheck, lint, les 2 niveaux de tests, Socket/OSV, gate dépendances.
7. **Validation du porteur** : revue des **tests (specs)** + **diff des dépendances** + **test manuel sur la recette**. Le porteur **mergue** quand tout est vert et validé.

## Workflow Git

- Hébergeur **GitHub**. **Une branche par tranche → Pull Request vers `main`**. **Conventional Commits**. C'est le porteur qui mergue (le dépôt n'a ni commit ni remote au démarrage : le premier commit établit `main`).

## Definition of Done d'une tranche

- [ ] comportements convenus testés et **verts** (2 niveaux) ;
- [ ] typecheck + lint propres ;
- [ ] `CONTEXT.md` / ADR à jour ;
- [ ] gate dépendances passé, CI verte ;
- [ ] image Docker build et démarre ;
- [ ] **documentation utilisateur** (`docs/utilisateur/`) à jour ;
- [ ] déployée en **recette** et **validée manuellement** par le porteur.

## Environnement de recette

> **Remplacé par `docs/adr/0016`** (recette par PR sur une copie du corpus, chaîne de snapshots). Le texte ci-dessous est conservé pour l'historique de la décision.

- = l'application dockerisée (**api + web + PostgreSQL**) via `docker compose`, déployée par l'IA sur le **Docker local du porteur** (Docker Desktop / WSL2 sous Windows 11), URL `localhost` stable.
- Terme « recette » choisi pour éviter la collision avec « les tests » (suite automatisée).
- **Données persistées** (volume conservé entre déploiements) : permet de **tester les scripts de migration sur données accumulées**. Seed **initial / additif**, jamais de reset.
- Migrations **forward-only** via `prisma migrate deploy` contre la base persistante ; **pas de reset** en recette.
- **Snapshot/backup du volume avant chaque migration** : une migration défectueuse ne doit pas détruire le corpus de test ; on restaure et on re-teste la version corrigée. (Recommandé, ajustable.)
- Les mêmes Dockerfiles multi-stage et `docker-compose.yml` servent de base au futur déploiement hébergé — repoussé tant que l'authentification n'est pas en place (un aperçu public d'une app sans auth serait exposé).

## Complémentarité des tests

- Tests d'intégration **Testcontainers** : base vierge → testent « migrer depuis zéro » et le comportement de l'API.
- **Recette** persistante : teste « migrer des données existantes » et l'ergonomie réelle. Les deux sont nécessaires.
