# Slice 2 — Capacités métier (carte + couverture)

## Job-to-be-done

Structurer la **carte des capacités** (visant à couvrir l'entreprise) et **mesurer la couverture applicative** — faire apparaître les **écarts** (capacités sans application).

## Conventions

Première table aux **conventions ADR 0011** : `sys_id`, `ref_id`, `sys_created_on/by`, `sys_updated_on/by`, `sys_mod_count`, table de compteurs `sys_number`. **Code en anglais**, **IHM en français** (i18n plus tard).

## Entité `Capability` (ADR 0012)

| Attribut            | Obligatoire | Notes                                                                          |
| ------------------- | ----------- | ------------------------------------------------------------------------------ |
| `name`              | **oui**     | **nom** (objet + activité nominalisée), pas un verbe ; unique entre sœurs      |
| `description`       | non         |                                                                                |
| `parent`            | non         | FK `sys_id` ; arbre **strict** (un seul parent), sans cycle ; racine = domaine |
| + colonnes standard | —           | `sys_id`, `ref_id` (`CAP01`…), `sys_*` (ADR 0011)                              |

Référence **hiérarchique** (ADR 0011), préfixe **`CAP`** : racine `CAP01`, enfant `CAP01.01`…

## Relation `Application ↔ Capability` (couverture)

- **Many-to-many** « supporte », table de lien avec `sys_id` + audit, **sans `ref_id`**, **sans attribut**.
- **Couverture** : capacités supportées par ≥ 1 application. **Écarts** : capacités supportées par 0 application.

## Hors périmètre v1

- **Pas de suppression d'une capacité** (création / édition / re-parentage seulement). Une suppression — même logique — imposerait de traiter les **relations en place** (pas de lien entre un objet **actif** et un objet **retiré**) ; cette **intégrité actif/inactif** sera traitée plus tard par des **règles de vérification du modèle** (cohérence), plutôt que par des règles en dur dans les IHM.
- Reportés : « degré d'adéquation » sur le lien ; maturité / criticité sur la capacité ; IHM dédiée de visualisation du graphe.

> Note langue : ce slice est le premier en **anglais** (code + colonnes, ADR 0011) ; l'IHM reste en français. Les tests-specs sont donc en anglais (révise la formulation française de l'ADR 0007 pour le nouveau code).
