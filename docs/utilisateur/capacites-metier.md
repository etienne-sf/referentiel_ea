# Capacités métier

Une **capacité métier** décrit **ce que l'organisation est capable de faire** (« Gérer les prospects », « Facturer »…), indépendamment de _comment_ (processus), de _qui_ (organisation) et de _avec quoi_ (applications). L'ensemble forme la **carte des capacités**, organisée en **arbre** (les capacités racines sont les grands domaines).

## La liste des capacités

Le menu **Capacités** affiche la liste, avec :

- **number** — l'identifiant fonctionnel (ex. `CAP000001`),
- **Nom**,
- **Parent** — la capacité de niveau supérieur (vide pour un domaine racine).

Cliquer sur une ligne ouvre la fiche en édition.

## Créer / modifier une capacité

Le formulaire (identique en création et en modification) comporte :

- **Nom** (obligatoire) — sous la forme « verbe + objet métier » ;
- **Description** (optionnel) ;
- **Capacité parente** (optionnel) — laisser vide pour un **domaine racine**.

Règles vérifiées par le serveur : le nom est obligatoire ; deux capacités **sœurs** (même parent) ne peuvent pas porter le même nom ; on ne peut pas créer de **cycle** (une capacité ne peut pas devenir sa propre ancêtre).

Comme pour les applications, il n'existe **pas de suppression** : l'historique est conservé (`docs/adr/0010`).

## Couverture des capacités

Le menu **Couverture** montre, pour chaque capacité, le **nombre d'applications** qui la supportent, et signale les **écarts** (capacités supportées par **aucune** application) — l'information la plus utile pour les ateliers métier.

> À ce stade, la création des liens application ↔ capacité se fait par l'API ; l'interface de gestion de ces liens viendra dans une évolution prochaine. La recette contient un lien d'exemple pour illustrer la couverture.
