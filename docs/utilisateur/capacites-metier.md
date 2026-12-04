# Capacités métier

Une **capacité métier** décrit **ce que l'organisation est capable de faire** (« Gérer les prospects », « Facturer »…), indépendamment de _comment_ (processus), de _qui_ (organisation) et de _avec quoi_ (applications). L'ensemble forme la **carte des capacités**, organisée en **arbre** (les capacités racines sont les grands domaines).

## La liste des capacités

Le menu **Capacités** affiche la liste, avec :

- **Numéro** — le **numéro** hiérarchique (ex. `CAP01`, `CAP01.01`…) : la liste est **triée par défaut** sur cette colonne, la **hiérarchie** apparaît ; **chaque numéro est un lien** vers la fiche,
- **Nom** et **Description** — **modifiables en ligne** (double-clic sur la cellule, `Entrée` pour valider ; mêmes règles que le formulaire),
- **Parent** — la capacité de niveau supérieur (vide pour un domaine racine), en lecture seule : on change de parent **dans la fiche** (le sous-arbre est alors renuméroté).

La liste offre les mêmes fonctions que celle des applications : tri, **critères de filtre** affichés au-dessus de la liste, **ordre des colonnes**, pagination (voir [catalogue des applications](./catalogue-des-applications.md#la-liste-des-applications)).

## Créer / modifier une capacité

Le formulaire (identique en création et en modification) comporte :

- **Nom** (obligatoire) — un **nom** (objet métier + activité nominalisée), **pas un verbe** : « Gestion de la relation client », « Facturation » (et non « Gérer les prospects »). Les verbes sont réservés aux processus. _Cette consigne est rappelée sous le champ._
- **Description** (optionnel) ;
- **Capacité parente** (optionnel) — laisser vide pour un **domaine racine**.

Le **numéro** (`CAP01`, `CAP01.01`…) est attribué automatiquement et reflète la position dans l'arbre. Si vous **changez le parent**, le numéro est **recalculé** (ainsi que ceux des sous-capacités).

Règles vérifiées par le serveur : le nom est obligatoire ; deux capacités **sœurs** (même parent) ne peuvent pas porter le même nom ; on ne peut pas créer de **cycle** (une capacité ne peut pas devenir sa propre ancêtre).

Comme pour les applications, il n'existe **pas de suppression** : l'historique est conservé (`docs/adr/0010`).

## Couverture des capacités

Le menu **Couverture** montre, pour chaque capacité, le **nombre d'applications** qui la supportent, et signale les **écarts** (capacités supportées par **aucune** application) — l'information la plus utile pour les ateliers métier.

C'est une liste comme les autres (tri, critères, colonnes, pagination côté base) : par exemple, le critère **Écart est égal à « Oui »** ne garde que les capacités non couvertes, et un tri décroissant sur **Applications** montre les plus couvertes. Le **numéro** ouvre la fiche de la capacité.

> À ce stade, la création des liens application ↔ capacité se fait par l'API ; l'interface de gestion de ces liens viendra dans une évolution prochaine. La recette contient un lien d'exemple pour illustrer la couverture.
