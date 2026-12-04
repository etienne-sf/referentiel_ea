# Composant de liste réutilisable encapsulant MUI X DataGrid

Le socle technique (`docs/socle-technique.md`) veut des **listes riches et homogènes** partout : tri, filtres, affichage/masquage de colonnes, **édition en ligne**, puis critères (clic droit) et cellules adossées aux listes de valeurs. Le `Datagrid` de React-Admin open-source **ne fait pas l'édition inline**, et réimplémenter une grille (surtout l'édition) serait le code le plus difficile et risqué à faire générer par l'IA.

Décision : un **composant de liste maison, unique et réutilisé par toutes les listes**, qui **encapsule MUI X DataGrid** (édition **Community**, MIT, gratuite). On démarre sur **tout ce que MUI X fait en standard** — tri, filtrage, visibilité des colonnes, **édition de cellule** — l'édition inline étant ainsi acquise **dès le départ, sans React-Admin Enterprise**. Les fonctions que MUI X ne couvre pas (ligne de filtres toujours visible avec la grammaire `abc`/`*abc`/`!abc`, barre de **critères** par clic droit, cellules **LOV**) seront ajoutées **par-dessus**, par tranches.

L'**encapsulation est une exigence** : MUI X est masqué derrière **notre propre API** (définition de colonnes, props), pour qu'il soit **remplaçable de façon transparente** (TanStack, autre grille) sans toucher les écrans appelants.

## Pourquoi MUI X (vs alternatives)

- **Famille MUI** déjà utilisée par React-Admin (thème, composants) → intégration visuelle naturelle.
- **Édition inline gratuite** en Community → évite RA Enterprise (payant) et le sur-mesure risqué.
- **Opérateurs de filtre personnalisables** → on y branchera `abc`/`*abc`/`!abc`.
- Écartés : **RA Enterprise** (licence payante) ; **TanStack Table** (headless, tout l'UI à dessiner) ; **tout custom sur le `Datagrid` RA** (réimplémenter l'édition inline).

## Conséquences à surveiller

- Nouvelle dépendance `@mui/x-data-grid` (passe par la gouvernance des dépendances, ADR 0004).
- On **câble MUI X sur notre `dataProvider`** : l'édition d'une cellule appelle `update`, donc la **validation reste côté serveur** (ADR 0006) ; **pas de suppression** (ADR 0010).
- Les listes **sortent du `Datagrid` natif de React-Admin** (on reste dans son `List`/data fetching ou on s'en détache selon les besoins) — part de travail d'intégration assumée.
- La **ligne de filtres toujours visible** est une fonction MUI X **Pro** ; en Community on la reconstruit en **surcouche** alimentant le `filterModel` — pas de licence requise.

## Limites Community et choix (2026-12-04)

MUI X **Community** ne permet qu'**un seul critère de filtre** à la fois et **interdit le réordonnancement des colonnes** (glisser-déposer : Pro). Décision du porteur : **rester en Community** et porter ces fonctions **dans notre composant** :

- **Critères** : état propre au composant (`Criterion[]` : colonne, opérateur, valeur), combinés en **ET**, envoyés au serveur (filtrage côté base), affichés en **puces supprimables** au-dessus de la liste. Le filtre natif de la grille est désactivé (`disableColumnFilter`) pour éviter deux mécanismes concurrents. Les critères sont une donnée simple et sérialisable → base des **filtres enregistrés** (backlog).
- **Colonnes (affichage + ordre)** : **une fenêtre dédiée** (notre composant, pas le panneau MUI X qui ne passe pas à l'échelle d'un objet à nombreux champs), ouverte par le **seul** bouton « Colonnes » de la barre d'outils : **champs disponibles** à gauche, **champs affichés** à droite, flèches → / ← pour ajouter / retirer, ↑ / ↓ pour **déplacer la sélection** (plusieurs champs à la fois). « Masquer » et « Gérer les colonnes » sont **retirés du menu d'en-tête** (`columnMenuColumnsItem: null`) ; la grille est **en français** (locale `frFR` de MUI X) ; préférences mémorisées **par navigateur** (`localStorage`, best effort) ; la grille affiche les colonnes dans l'ordre fourni.
- **Toutes les listes** passent par ce composant (applications, capacités, couverture, et toutes les suivantes) : **garde-fou ESLint** (`no-restricted-imports` de `List` / `Datagrid` React-Admin dans `web/src`).
- Coût assumé : UX moins fluide que le glisser-déposer Pro ; code maison à maintenir (couvert par les specs E2E `e2e/tests/liste.spec.ts`).
