# Socle technique — spécifications transverses

Capacités **transverses** s'appliquant à **toutes les entités / tous les écrans** du référentiel. Ce socle complète les décisions déjà actées (réutilisées telles quelles) :

- conventions de tables ServiceNow (`docs/adr/0011`) ; **pas de suppression physique** (`docs/adr/0010`) ;
- **validation faisant autorité côté serveur** (`docs/adr/0006`) ; code anglais / IHM française (i18n à venir) ;
- **composant de liste maison encapsulant MUI X DataGrid**, remplaçable de façon transparente (`docs/adr/0013`) ;
- **standard des formulaires** (Enregistrer / Fermer + pop-in) et **versioning** des données via `sys_mod_count` (`docs/adr/0014`) ;
- **catalogue des types de champs** (chaîne, texte, html, entier, décimal, date, heure, date/heure, liste de valeur, url, référence) (`docs/adr/0015`).

> Statut : **spécification** (à implémenter par tranches). Les **décisions à confirmer** sont signalées `🟠`.

---

## 1. Comportement standard des listes

### 1.1 Tri

- Tri **par colonne affichée**, ordre **croissant / décroissant** (clic sur l'en-tête).

### 1.2 Ligne de filtres par colonne

- Une **première ligne** de la liste, **affichable / masquable**, contient **un champ de saisie par colonne**.
- **Grammaire de filtre** (par champ) :
  - `abc` → la valeur **commence par** `abc` ;
  - `*abc` → la valeur **contient** `abc` ;
  - `!abc` → la valeur est **différente de** `abc`.
- 🟠 **À confirmer** : insensible à la casse ? combinaison du `!` avec `*` (`!*abc` = « ne contient pas ») ? `abc*` accepté ? Recommandation : **insensible à la casse**, `!` = négation du critère (`!abc` ≠ `abc`, `!*abc` = ne contient pas), un champ vide = pas de filtre.

### 1.3 Critères (clic droit) et barre de critères

- **Clic droit sur une valeur** → menu : **« Filtrer sur cette valeur »** (ne garder que les lignes égales) ou **« Exclure cette valeur »**.
- La **liste des critères actifs** est affichée **au-dessus de la liste** (puces supprimables).
- 🟠 **Combinaison** : recommandation — **ET** entre colonnes ; **OU** entre critères « inclure » d'une même colonne ; la ligne de filtres (1.2) et les critères (1.3) se cumulent en **ET**.
- ✅ **Livré (tranche 1)** : **barre de critères** (puces supprimables, « Tout effacer ») alimentée par un bouton **Filtrer** (colonne + opérateur + valeur) ; critères combinés en **ET** côté base ; état propre au composant, MUI X Community étant limité à un critère (ADR 0013). **Reste** : clic droit « Filtrer sur / Exclure cette valeur », **OU** intra-colonne, négation.

### 1.3bis Colonnes : affichage et ordre

- ✅ **Livré (tranche 1)** : **une fenêtre « Colonnes »** (seul point d'entrée : le bouton de la barre d'outils) avec **champs disponibles** à gauche et **champs affichés** à droite ; flèches → / ← pour ajouter / retirer, ↑ / ↓ pour **déplacer un ou plusieurs champs sélectionnés** ; « Par défaut », « Annuler », « Appliquer » ; préférences **mémorisées par navigateur**. Le glisser-déposer des en-têtes est une fonction MUI X **Pro** (non retenue, ADR 0013).
- Plus tard : **préférences de liste enregistrées** côté serveur, par utilisateur et par liste (backlog).

### 1.5bis Toutes les listes

- **Toutes les listes, présentes et à venir**, passent par le composant du socle (`web/src/DataList.tsx`) : applications, capacités, couverture. **Garde-fou** : ESLint interdit d'importer `List` / `Datagrid` de React-Admin dans `web/src`.

### 1.4 Édition en ligne des cellules

- Les **cellules sont éditables** directement dans la liste ; **les règles de gestion des formulaires s'appliquent** (validation serveur, mêmes contraintes).
- ✅ **Acquis** : fourni en **standard par MUI X DataGrid** (Community) — voir ADR 0013. L'édition d'une cellule appelle `update` (validation serveur, ADR 0006) ; pas de suppression (ADR 0010). Disponible **dès la 1ʳᵉ tranche**, sans RA Enterprise.

### 1.5 Application

- Ces comportements sont **génériques** : toute liste (applications, capacités, futures entités) en bénéficie via le **composant de liste maison** encapsulant MUI X (ADR 0013).

---

## 1bis. Formulaires (standard) — ADR 0014

Comportement **imposé à tous les formulaires** :

- boutons **« Enregistrer »** + **« Fermer »** (pas de « Supprimer », ADR 0010) ;
- **« Fermer »** avec des **modifications non enregistrées** → **pop-in** : **Enregistrer** / **Abandonner les modifications** / **Annuler** ;
- réalisé par un **composant partagé** (`FormToolbar`) ; l'état « modifié » vient de react-hook-form.

**Versioning** : toute modification **incrémente `sys_mod_count`** (numéro de version, ADR 0011), **quel que soit le canal** (formulaire, édition en ligne, API) — l'écriture passant toujours par le serveur (ADR 0006).

---

## 1ter. Types de champs (standard) — ADR 0015

Tout champ de formulaire est d'un **type prédéfini** (chaîne, texte, html, entier, nombre décimal, date, heure, date/heure, **liste de valeur**, url, **référence**). Le type fixe le **rendu**, la **validation serveur** et les **paramètres** (longueur max, nom de LOV, table cible…). Détail et règles : **ADR 0015**. Dépendances : assainissement HTML (serveur), registre des tables référençables, LOV (tranche 4).

---

## 2. Listes de valeurs (LOV) paramétrables

Remplace les **listes fermées codées en dur** (aujourd'hui : statut, criticité, nombre d'utilisateurs…) par un **référentiel de valeurs administrable sans code**.

### 2.1 Modèle

- Une **liste de valeurs** est identifiée par son **nom = `NomDeLaTable.NomDuChamp`** (ex. `Application.status`).
- Chaque liste contient des **entrées** :
  - **code** (valeur stockée, stable) ;
  - **libellé** (affiché à l'utilisateur) ;
  - **numéro d'ordre** (ordre d'affichage dans les listes déroulantes) ;
  - **statut actif / inactif**.
- Tables aux conventions ADR 0011 (`sys_id`, `number`, `sys_*`).
- 🟠 **À confirmer** : deux tables (`list_of_values` + `list_of_values_entry`) ou une seule avec colonne « nom de liste » ? Recommandation : **deux tables** (la liste, puis ses entrées).

### 2.2 Écran d'administration

- **La liste des listes** est affichée, avec les colonnes : **nom** (`Table.Champ`), **code**, **libellé**, **numéro d'ordre**, **statut actif/inactif** — éditables (CRUD des entrées).

### 2.3 Sémantique actif / inactif (cohérent ADR 0010)

- Une entrée **inactive** n'est **plus proposée** à la saisie de **nouvelles** valeurs…
- … mais les enregistrements **existants** qui la référencent **restent valides** (historique conservé, pas de suppression).
- La **validation serveur** d'un champ à liste fermée vérifie que la valeur est un **code de la LOV** correspondante.

### 2.4 Migration

- Les listes fermées actuelles (`Application.statut`, `Application.criticiteMetier`, `Application.nombreUtilisateurs`) deviennent des **LOV** ; la validation domaine interroge la LOV au lieu d'un tableau codé.
- 🟠 **À confirmer** : périmètre de migration (toutes en une fois, ou au fil de l'eau).

---

## 3. Découpage proposé en tranches

Le socle est trop gros pour une seule tranche. Ordre suggéré :

1. **Composant de liste encapsulant MUI X** (fonctions **standard** : tri, filtres, visibilité des colonnes, **édition inline**), appliqué aux listes existantes (applications, capacités).
2. **Ligne de filtres toujours visible** + grammaire `abc` / `*abc` / `!abc` (surcouche sur le `filterModel`).
3. **Critères clic droit + barre de critères**.
4. **LOV — administration** (CRUD des listes et entrées) + **intégration** (la validation et les listes déroulantes lisent la LOV ; migration des listes fermées actuelles).

---

## 4. Décisions

- **✅ Architecture** : composant maison encapsulant **MUI X DataGrid**, on démarre sur ses fonctions **standard** (ADR 0013).
- **✅ 1.4** édition en ligne : **acquise** via MUI X (standard).
- 🟠 **1.2** grammaire de filtre (casse, `!*`, `abc*`) — à figer à la tranche 2.
- 🟠 **1.3** combinaison des critères (ET/OU) — à figer à la tranche 3.
- 🟠 **2.1** une ou deux tables LOV — à figer à la tranche 4.
- 🟠 **2.4** périmètre de migration des listes fermées — à figer à la tranche 4.
