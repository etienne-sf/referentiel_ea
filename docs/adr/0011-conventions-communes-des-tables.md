# Conventions communes à toutes les tables (inspiré de ServiceNow)

Toute table porte un **jeu de colonnes standard**, aux **noms ServiceNow**. S'applique à **toute nouvelle table**.

## Colonnes standard

- **`sys_id`** — **UUID généré par le système**, clé primaire, **jamais montré aux utilisateurs**. Sert **exclusivement aux relations** (clés étrangères entre entités).
- **`number`** — identifiant **fonctionnel**, **présenté aux utilisateurs**, **toujours unique**. Forme `PREFIXEnnnnnnnn` : préfixe de **2 à 4 lettres** par type d'entité (ex. `CAP` pour les capacités) + **numéro de séquence** à largeur fixe (complété de zéros). Généré par le système ; **modifiable uniquement par un administrateur** (lorsque les droits seront gérés). La valeur doit **rester unique**. Ne sert **pas** aux relations.
- **`sys_created_on`** — date de création.
- **`sys_created_by`** — utilisateur créateur _(renseigné une fois l'authentification en place)_.
- **`sys_updated_on`** — date de dernière mise à jour.
- **`sys_updated_by`** — utilisateur de dernière mise à jour _(idem)_.
- **`sys_mod_count`** — compteur de modifications (entier, `0` à la création, **incrémenté à chaque mise à jour**).

## Génération du `number` — table des compteurs

- Une table **`sys_number`** (table des propriétés / compteurs) tient, **par type d'entité** : le **préfixe** et le **prochain numéro de séquence** (initialisé à **1**).
- À la création d'une entité : on **lit puis incrémente** le compteur du type de façon **transactionnelle** (pour garantir l'unicité, même en concurrence), et `number = préfixe + numéro` (complété de zéros).

## Langue

- **Noms de colonnes en anglais** (ServiceNow). Tout le **code** en anglais ; **IHM en français** pour l'instant, **internationalisée plus tard** (anglais → français).

## Portée & dette technique

- **Toute nouvelle table** applique ces conventions dès sa création.
- La **mise en conformité des tables existantes** (Application : colonnes françaises, sans `number`, sans colonnes `sys_*`) est une **dette technique** à traiter dans une itération ultérieure.
