# Catalogue des applications

Le catalogue recense les **applications** du SI. Une application y est une _application logique métier_ : un système nommé, perçu par le métier, indépendamment de son déploiement (voir le glossaire `CONTEXT.md`).

## La liste des applications

À l'ouverture, l'outil affiche la **liste des applications**, dans une grille de données (socle technique, `docs/adr/0013`). On peut :

- **trier** : cliquer sur l'en-tête d'une colonne (clic répété pour inverser l'ordre) ;
- la **barre d'outils** de la liste (au-dessus des en-têtes) porte les **critères actifs** et les boutons **Filtrer** et **Colonnes** ;
- **filtrer** : bouton **Filtrer** → choisir la colonne, l'opérateur (contient, est égal à, commence par, se termine par, est vide, n'est pas vide) et la valeur, puis **Ajouter le critère**. Les **critères actifs** s'affichent **au-dessus de la liste** ; ils se **cumulent** (une ligne doit les satisfaire tous) ; la croix d'un critère le **retire**, **Tout effacer** les retire tous ;
- **choisir et ordonner les colonnes** : bouton **Colonnes** → une fenêtre avec les **champs disponibles** à gauche et les **champs affichés** à droite. Cliquer sur un ou plusieurs champs pour les sélectionner, puis **→** pour les ajouter, **←** pour les retirer (un double-clic fait de même) ; **↑ / ↓** déplacent les champs affichés sélectionnés, plusieurs à la fois. **Par défaut** revient à l'écran d'origine ; **Appliquer** valide, **Annuler** abandonne. Ces choix sont **conservés sur ce navigateur** ;
- **paginer** (réglages en bas) ;
- **éditer en ligne** : **double-cliquer** sur une cellule pour modifier sa valeur directement dans la liste.

Le **tri, les filtres et la pagination sont exécutés côté base de données** (conçu pour de **gros volumes**). La première colonne **« Numéro »** (l'identifiant fonctionnel, ex. `APP000001`) est en lecture seule : **chaque numéro est un lien** qui ouvre la **fiche complète** (formulaire).

## Créer une application

1. Cliquer sur le bouton de **création** (« Create »).
2. Renseigner le formulaire (voir les champs ci-dessous).
3. Cliquer sur **Enregistrer**.

> **Standard de tous les formulaires** : deux boutons, **Enregistrer** et **Fermer**. Si vous cliquez **Fermer** avec des modifications non enregistrées, une fenêtre demande s'il faut **Enregistrer**, **Abandonner les modifications**, ou **Annuler**. Chaque enregistrement incrémente le **numéro de version** de la donnée.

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

Deux possibilités :

- **En ligne** : **double-cliquer** sur une cellule de la liste, saisir la nouvelle valeur, valider (`Entrée`). Les **mêmes règles** que le formulaire s'appliquent (la **validation serveur** fait foi ; en cas d'erreur, la cellule revient à sa valeur).
- **Par la fiche** : cliquer sur le **numéro** de la ligne (lien) ; la fiche s'ouvre avec le **même formulaire** que la création (titre « Application {nom} »). Modifier puis **Enregistrer**.

## Décommissionner une application

Il n'existe **pas de suppression** dans l'outil : rien n'est jamais effacé, l'historique est conservé (décision d'architecture `docs/adr/0010`). Pour retirer une application du parc actif, on **change son statut** :

- `En décommissionnement` pendant la phase de retrait,
- puis `Décommissionnée` une fois le retrait terminé.

L'application reste enregistrée et consultable.

## Astuce — navigation au clavier

Dans les listes déroulantes (Statut, Criticité, Nombre d'utilisateurs), on peut naviguer au **clavier** : `Tab` pour atteindre le champ, **flèches** haut/bas pour choisir, `Tab` pour valider et passer au champ suivant.
