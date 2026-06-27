# Carte des capacités : arbre strict + couverture applicative

## Carte des capacités

La carte des capacités métier est un **arbre strict** :

- chaque capacité a **au plus un parent** (relation `parent` récursive) ;
- **profondeur libre** (pas de niveaux figés) ; les capacités **racines** (sans parent) sont les **domaines** de capacités ;
- **identité** : `sys_id` technique ; le **nom est unique parmi les capacités sœurs** (même parent), pas d'unicité globale forcée.
- **référence (`ref_id`)** : **hiérarchique** (ADR 0011) — racine `CAP01`, enfant `CAP01.01`… Triée, la liste révèle l'arbre. Affectée à la création, stable ensuite (un re-parentage ne la recalcule pas en v1).

La **complétude** (couvrir toute l'entreprise) est un **objectif de gouvernance / d'ateliers métier**, **non contrainte** par l'outil.

## Nommage des capacités

Une capacité se nomme par un **nom** (objet métier + activité nominalisée), **pas un verbe** : « Gestion de la relation client », « Facturation » — et **non** « Gérer les prospects ». Les constructions verbe-nom sont réservées aux **processus** / chaînes de valeur. Convention alignée **BIZBOK** et **LeanIX** ; rappelée en **consigne** dans le formulaire de saisie.

## Couverture applicative

Relation **application ↔ capacité** de cardinalité **many-to-many** (« l'application supporte la capacité »), **sans attribut** en v1 (le « degré d'adéquation » est reporté). Elle fait apparaître :

- **Couverture** : capacités supportées par ≥ 1 application ;
- **Écarts (gaps)** : capacités supportées par **aucune** application — signal métier le plus précieux ;
- (Redondance : capacités sur-supportées — rationalisation, plus tard.)

## Pourquoi ces choix

- **Arbre strict** : rend la **couverture calculable sans double comptage** et la carte lisible (aligné LeanIX).
- **Many-to-many** : reflète la réalité (une application couvre plusieurs capacités et inversement).
- **Pas d'attribut sur le lien / la complétude non contrainte** : on reste sur le quick win (structurer + mesurer), sans sur-modéliser.

## Conséquences

- La table de **lien** application ↔ capacité porte `sys_id` + colonnes d'audit, **mais pas de `ref_id`** (ce n'est pas une entité référencée par les utilisateurs) — exception assumée à l'ADR 0011.
- Le **re-parentage** d'une capacité doit **interdire les cycles** (une capacité ne peut pas devenir son propre ancêtre).
