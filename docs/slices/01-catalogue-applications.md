# Slice 1 — Catalogue des applications

Premier périmètre livré du référentiel d'EA. Quick win servant aussi à roder la méthode de développement.

## Job-to-be-done

Savoir **quelles applications existent, à quoi elles servent, et qui contacter**. Répondre à « quel est notre parc applicatif » a de la valeur dès quelques dizaines de fiches.

## Entité : Application

Application logique métier (voir `CONTEXT.md` et `docs/adr/0001`). Une IHM permet de créer / lister / consulter / modifier les fiches. **Pas d'authentification en v1** (voir `docs/adr/0002` pour le non-modèle des acteurs).

### Attributs

| Attribut               | Type                | Obligatoire  | Notes                                                                    |
| ---------------------- | ------------------- | ------------ | ------------------------------------------------------------------------ |
| Identifiant            | id technique stable | oui (généré) | clé du référentiel, immuable                                             |
| Nom                    | texte               | **oui**      | nom perçu par le métier                                                  |
| Description courte     | texte               | non          | « à quoi ça sert » en une phrase                                         |
| Statut de cycle de vie | liste fermée        | **oui**      | `En projet` · `En service` · `En décommissionnement` · `Décommissionnée` |
| Criticité métier       | liste fermée        | non          | `Critique` · `Importante` · `Standard`                                   |
| Techno                 | texte libre         | non          | documentaire, non agrégeable (assumé)                                    |
| Nombre d'utilisateurs  | liste fermée        | non          | `1–10` · `11–100` · `101–1 000` · `> 1 000`                              |
| URL de prod            | texte (URL)         | non          |                                                                          |

### Responsabilités (champs structurés, axe métier / SI)

| Responsabilité     | Axe    | Cardinalité                    | Stockage v1           |
| ------------------ | ------ | ------------------------------ | --------------------- |
| Responsable métier | métier | **exactement 1** (obligatoire) | nom d'acteur en texte |
| Chef de projet     | SI     | 0..1                           | nom d'acteur en texte |

Le jeu de responsabilités est extensible (ex. Architecte plus tard). Pas d'entité Acteur ni d'organisation en v1.

## Hors périmètre v1 (rattachés plus tard)

- Authentification / habilitations (RBAC).
- Entité Acteur, organisation de l'entreprise, agrégation « responsable métier de domaine ».
- Capacités métier, processus, interfaces, flux, axe budgétaire.
