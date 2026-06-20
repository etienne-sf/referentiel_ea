# Aucune suppression physique : suppression logique et conservation de l'historique

Aucun élément du référentiel n'est jamais **supprimé physiquement**. L'historique est **toujours conservé**. Toute « suppression » est **logique** :

- Pour une **application** : le statut de cycle de vie **« Décommissionnée »** (cf. `CONTEXT.md` et `docs/adr/0001`).
- Pour les autres entités (à venir) : un état logique équivalent ou un indicateur d'archivage + date de fin.

## Pourquoi

- Un référentiel d'EA est la **mémoire du SI dans le temps** : l'analyse d'impact, les audits et la question « qu'est-ce qui existait à telle date ? » exigent l'historique. Une suppression physique détruit cette **traçabilité**, valeur fondamentale de l'EA (cf. TOGAF).
- La suppression logique **préserve les relations** pour l'analyse d'impact : une application décommissionnée peut rester référencée par des flux ou projets historiques.
- Cohérent avec les **données persistées en recette** (`docs/adr/0008`) et la future fonction d'**audit / versioning** (cf. `docs/vision-cible.md`, B5).

## Conséquences

- **Aucun `delete` physique** dans les repositories (pas de `prisma.delete`, pas de `DELETE` SQL). « Supprimer » = mise à jour d'un **état logique** (ex. statut). Le `delete` du data provider React-Admin réalise un **décommissionnement**, pas une suppression en base.
- Les listes et cartographies **filtrent par défaut** les éléments décommissionnés/archivés, mais ceux-ci restent **interrogeables** (historique, vue « à une date »).
- Chaque modèle d'entité intègre **dès sa conception** son moyen de suppression logique (statut ou indicateur d'archivage + date).
- Le slice « suppression » du backlog est donc un **décommissionnement logique**, pas une suppression physique.
