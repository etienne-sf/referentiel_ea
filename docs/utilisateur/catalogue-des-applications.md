# Catalogue des applications

Le catalogue recense les **applications** du SI. Une application y est une _application logique métier_ : un système nommé, perçu par le métier, indépendamment de son déploiement (voir le glossaire `CONTEXT.md`).

## La liste des applications

À l'ouverture, l'outil affiche la **liste des applications**, avec les colonnes :

- **Nom**
- **Statut** (cycle de vie)
- **Responsable métier**
- **Criticité**
- **Utilisateurs** (fourchette)

La liste est **paginée** (choisir le nombre de lignes par page en bas). **Cliquer sur une ligne ouvre la fiche en édition.**

## Créer une application

1. Cliquer sur le bouton de **création** (« Create »).
2. Renseigner le formulaire (voir les champs ci-dessous).
3. Cliquer sur **Enregistrer** (« Save »).

### Champs d'une application

| Champ                  | Obligatoire | Valeurs                                                                                          |
| ---------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| **Nom**                | **oui**     | texte libre                                                                                      |
| Description courte     | non         | texte libre                                                                                      |
| **Statut**             | **oui**     | `En projet` · `En service` · `En décommissionnement` · `Décommissionnée` (défaut : _En service_) |
| Criticité métier       | non         | `Critique` · `Importante` · `Standard`                                                           |
| Techno                 | non         | texte libre                                                                                      |
| Nombre d'utilisateurs  | non         | `1–10` · `11–100` · `101–1 000` · `> 1 000`                                                      |
| URL de prod            | non         | adresse web                                                                                      |
| **Responsable métier** | **oui**     | texte libre                                                                                      |
| Chef de projet         | non         | texte libre                                                                                      |

Les champs **Statut**, **Criticité** et **Nombre d'utilisateurs** sont des **listes fermées** : on choisit une valeur parmi celles proposées.

> **Validation** : les règles (champs obligatoires, valeurs autorisées) sont **vérifiées par le serveur**, qui fait toujours foi. Si une règle n'est pas respectée, un message d'erreur l'indique et l'enregistrement est refusé.

## Modifier une application

Cliquer sur la ligne de l'application dans la liste : la **fiche s'ouvre en édition**, avec le **même formulaire** que la création. Le titre de la page reprend le **nom** de l'application (« Application {nom} »). Modifier puis **Enregistrer**.

## Décommissionner une application

Il n'existe **pas de suppression** dans l'outil : rien n'est jamais effacé, l'historique est conservé (décision d'architecture `docs/adr/0010`). Pour retirer une application du parc actif, on **change son statut** :

- `En décommissionnement` pendant la phase de retrait,
- puis `Décommissionnée` une fois le retrait terminé.

L'application reste enregistrée et consultable.

## Astuce — navigation au clavier

Dans les listes déroulantes (Statut, Criticité, Nombre d'utilisateurs), on peut naviguer au **clavier** : `Tab` pour atteindre le champ, **flèches** haut/bas pour choisir, `Tab` pour valider et passer au champ suivant.
