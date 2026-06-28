# Standard des formulaires : Enregistrer / Fermer + versioning des données

Comportement **transverse** imposé à **tous les formulaires** du référentiel, et règle de **versioning** des données. Sujet de mise au standard (socle technique, `docs/socle-technique.md`).

## Boutons standard

Tout formulaire (création comme édition) propose **exactement** :

- **« Enregistrer »** — valide et enregistre (la validation fait autorité côté serveur, ADR 0006) ;
- **« Fermer »** — ferme **sans enregistrer**.

Pas de bouton **« Supprimer »** : la suppression physique est interdite (ADR 0010).

## Fermeture avec modifications non enregistrées

Si l'utilisateur clique **« Fermer »** alors que le formulaire a été **modifié**, une **pop-in** s'ouvre et propose :

- **Enregistrer** (enregistre puis ferme) ;
- **Abandonner les modifications** (ferme sans enregistrer) ;
- **Annuler** (reste sur le formulaire).

Sans modification, « Fermer » revient directement à la liste.

## Réalisation

Un **composant partagé** (`FormToolbar`) encapsule ce comportement et est appliqué à **tous** les formulaires (Applications, Capacités, à venir). L'état « modifié » provient de **react-hook-form** (`isDirty`), déjà sous React-Admin.

## Versioning — `sys_mod_count`

**Toute modification incrémente le numéro de version** de la donnée. C'est le rôle de **`sys_mod_count`** (ADR 0011) : entier, `0` à la création, **+1 à chaque mise à jour**.

- La règle vaut **quel que soit le canal** : formulaire, **édition en ligne** dans les listes, ou API. Comme **toute** écriture passe par le **cas d'usage côté serveur** (ADR 0006), l'incrément y est centralisé et donc systématique.
- `sys_mod_count` est présent sur **toutes les entités modifiables** (y compris l'**Application**, qui l'a obtenu ici ; le reste de sa mise en conformité ADR 0011 demeure une dette).
- Bénéfice à venir : base d'un **verrouillage optimiste** (détecter deux éditions concurrentes).
