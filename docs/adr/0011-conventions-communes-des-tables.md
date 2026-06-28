# Conventions communes à toutes les tables (inspiré de ServiceNow)

Toute table porte un **jeu de colonnes standard**, aux **noms ServiceNow**. S'applique à **toute nouvelle table**.

## Colonnes standard

- **`sys_id`** — **UUID généré par le système**, clé primaire, **jamais montré aux utilisateurs**. Sert **exclusivement aux relations** (clés étrangères entre entités).
- **`number`** (le **numéro**) — identifiant **fonctionnel**, **présenté aux utilisateurs**, **toujours unique**. Sa forme **dépend du type de données** (voir ci-dessous). Généré par le système ; **modifiable uniquement par un administrateur** (lorsque les droits seront gérés). Ne sert **pas** aux relations (c'est `sys_id` qui les porte).
- **`sys_created_on`** — date de création.
- **`sys_created_by`** — utilisateur créateur _(renseigné une fois l'authentification en place)_.
- **`sys_updated_on`** — date de dernière mise à jour.
- **`sys_updated_by`** — utilisateur de dernière mise à jour _(idem)_.
- **`sys_mod_count`** — **numéro de version** de la donnée : entier, `0` à la création, **incrémenté à chaque modification, quel que soit le canal** (formulaire, édition en ligne, API) — cf. ADR 0014.

## Génération du numéro (`number`)

La forme **dépend du type de données** :

- **Données linéaires** (applications…) : `PREFIXE` + **numéro de séquence** à largeur fixe (ex. `APP000123`). Préfixe de 2 à 4 lettres par type d'entité.
- **Données hiérarchiques** (capacités, fonctionnalités, composants applicatifs…) : le numéro **reflète la position dans l'arbre** — racine = `PREFIXE` + séquence à 2 chiffres (ex. `CAP01`) ; enfant = `<numéro du parent>.NN` (ex. `CAP01.01`, `CAP01.02`). Ainsi, **trier la liste fait apparaître la hiérarchie**.

Une table **`sys_number`** tient un **compteur par scope** (clé `scope` = préfixe pour les linéaires et les racines ; `sys_id` du parent pour les enfants), initialisé à **1** et incrémenté de façon **transactionnelle** (unicité même en concurrence).

Le numéro est affecté à la **création**, et **recalculé au re-parentage** des données hiérarchiques : le nouveau numéro est **propagé à tout le sous-arbre** (les descendants conservent leur position relative).

## Langue

- **Noms de colonnes en anglais** (ServiceNow). Tout le **code** en anglais ; **IHM en français** pour l'instant, **internationalisée plus tard** (anglais → français).

## Portée & dette technique

- **Toute nouvelle table** applique ces conventions dès sa création.
- La **mise en conformité des tables existantes** (Application : colonnes françaises, sans `number`, sans colonnes `sys_*`) est une **dette technique** à traiter dans une itération ultérieure.
