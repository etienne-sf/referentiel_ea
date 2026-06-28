# Catalogue des types de champs (standard de saisie)

Comportement **transverse** : tout champ de formulaire est d'un **type prédéfini** du catalogue ci-dessous. Le type détermine le **rendu** (composant de saisie), les **règles de validation** et les **paramètres** à fournir à la définition du champ. C'est la base d'un futur **dictionnaire de données** et des **règles de vérification du modèle**.

Principe directeur (ADR 0006) : la **validation fait autorité côté serveur** ; l'IHM n'est qu'une aide à la saisie. Tout contrôle ci-dessous est **garanti par le serveur** (et reproduit dans l'IHM pour le confort).

## Catalogue

| Type                | Rendu                    | Validation serveur                                 | Paramètres                        |
| ------------------- | ------------------------ | -------------------------------------------------- | --------------------------------- |
| **chaîne**          | saisie **1 ligne**       | longueur ≤ **max**                                 | longueur max                      |
| **texte**           | saisie **multi-ligne**   | longueur ≤ **max**                                 | longueur max                      |
| **html**            | éditeur multi-ligne      | **balises sûres uniquement**, **aucun JavaScript** | (jeu de balises autorisées)       |
| **entier**          | saisie numérique         | **entier**                                         | (min / max, optionnel)            |
| **nombre décimal**  | saisie numérique         | **nombre**                                         | (précision, optionnel)            |
| **date**            | sélecteur de date        | date valide                                        | —                                 |
| **heure**           | sélecteur d'heure        | heure valide                                       | —                                 |
| **date/heure**      | sélecteur date + heure   | date/heure valide                                  | —                                 |
| **liste de valeur** | liste déroulante         | valeur ∈ **codes actifs** de la LOV                | **nom de la LOV** (`Table.Champ`) |
| **url**             | saisie 1 ligne           | **format URL** valide                              | —                                 |
| **référence**       | sélecteur (autocomplete) | **`sys_id` existant** dans la table cible          | **table cible** (obligatoire)     |

## Règles transverses

- **html** : seules des balises d'une **liste blanche** (mise en forme simple) sont conservées ; **scripts, gestionnaires d'événements (`onclick`…) et attributs dangereux sont supprimés** au moment de l'enregistrement (assainissement **côté serveur**).
- **liste de valeur** : s'appuie sur le **référentiel de valeurs (LOV)** du socle (`docs/socle-technique.md` §2). Le champ référence une LOV par son nom `Table.Champ` ; la valeur stockée est le **code**.
- **référence** : stocke le **`sys_id`** d'une ligne d'une **autre table** (relation, ADR 0011). La **table cible** est fixée à la définition du champ.

## Conséquences / dépendances

- **Assainissement HTML** : nouvelle dépendance serveur (gouvernance des dépendances, ADR 0004) ; éventuel éditeur riche côté IHM.
- **référence** : nécessite un **registre des tables référençables**.
- **liste de valeur** : support complet conditionné à la **mise en place des LOV** (socle, tranche 4) ; transitoirement, des listes codées en dur.
- Côté IHM, ces types sont rendus via des **composants de saisie partagés** (réutilisables comme le composant de liste, ADR 0013).
