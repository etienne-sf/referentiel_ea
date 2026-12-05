# Recette par PR et chaîne de snapshots du corpus de recette

Remplace, dans `docs/adr/0008`, la section « Environnement de recette » (une base persistante unique, migrée sur place avec backup manuel recommandé).

Chaque PR est recettée sur **sa propre pile Docker**, démarrée à partir d'une **copie** du corpus de recette. Le corpus n'est plus un volume Docker vivant : c'est une **chaîne de snapshots** (`pg_dump`) historisés. Une recette validée **et mergée** devient le snapshot suivant de la chaîne, point de départ de la recette suivante.

## Pourquoi

- **Une migration ratée ne détruit plus le corpus** : on jette la pile de la PR, l'original n'a jamais été touché (plus de restauration manuelle).
- **Les données évoluent avec le code** : sans promotion, chaque PR rejouerait toutes les migrations depuis une base figée. La chaîne fait que chaque migration s'applique sur les données accumulées par les recettes précédentes (y compris les saisies manuelles du porteur).
- **On peut revenir en arrière** : chaque snapshot est historisé avec sa filiation ; on peut repartir d'une version antérieure.
- Plusieurs PR peuvent être en recette **en parallèle** (une pile par PR, ports dédiés).

## Le cycle

1. **Entrée** — `pnpm recette:pr <n>` : worktree git du code de la PR (le répertoire de travail n'est pas touché) ; pile Compose `ea-pr-<n>` ; base restaurée depuis le **snapshot de tête** (mémorisé comme _snapshot de départ_ de la PR).
2. **Montée de version vérifiée automatiquement**, **avant** le démarrage de l'API (donc avant le seed, qui pourrait masquer une migration défaillante) :
   - `prisma migrate deploy` puis `prisma migrate status` (tout appliqué, aucun échec) ;
   - **dérive de schéma** : `prisma migrate diff` base ↔ `schema.prisma` doit être vide ;
   - **aucune perte de lignes** : comptage par table avant / après (après ≥ avant, aucune table disparue) ;
   - **contrôles propres à la migration** (convention) : `api/prisma/verify/<nom_de_la_migration>.sql`, requêtes séparées par `;` dont chacune doit renvoyer **0 ligne** (ex. « aucune application sans `number` ») — seule façon de vérifier le _sens_ métier d'une migration.
3. **Démarrage** de l'API et du front, contrôle de fumée, **URL** fournie ; **rapport** affiché et publié **en commentaire de la PR** (trace de ce qui a été vérifié avant merge).
4. **Recette manuelle** par le porteur sur l'URL.
5. **Sortie — automatique** : `pnpm recette:sync` interroge GitHub pour chaque pile en cours et la clôture selon l'état de sa PR :
   - PR **mergée** → la base de la PR est `pg_dump`ée et devient le **snapshot N+1** (nouvelle tête), un commentaire le signale sur la PR, puis la pile est détruite ;
   - PR **fermée sans merge** → pile détruite, la tête ne bouge pas ;
   - PR **ouverte** → rien.

   La synchronisation est **lancée d'office en tête de `recette:pr`, `recette:status` et `recette:list`** : une PR mergée est promue au premier usage de l'outil sur le poste qui porte sa pile, et une **nouvelle recette ne part jamais d'une tête périmée** (si une promotion est refusée, `recette:pr` refuse de créer une nouvelle pile tant que ce n'est pas réglé). Plusieurs PR mergées sont promues dans l'ordre des merges ; une promotion refusée laisse sa pile en place. Le déclenchement ne peut pas venir de GitHub tant que la pile et les snapshots sont locaux (phase 1) ; il deviendra possible avec le stockage partagé (phase 2).

   `pnpm recette:close <n>` reste disponible pour une clôture manuelle, et `--discard` pour abandonner la recette d'une PR encore ouverte.

## Commits ajoutés pendant la recette

Ré-exécuter `pnpm recette:pr <n>` : par défaut la recette est **cumulative** (on garde la base de la PR, seules les nouvelles migrations s'appliquent). `--reset` repart du snapshot de départ de la PR (abandon de la phase de recette précédente). L'outil détecte :

| Les nouveaux commits…                                    | Décision                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| ne touchent pas aux migrations                           | cumulatif                                                                |
| ajoutent une migration                                   | cumulatif (le rapport rappelle que `--reset` existe)                     |
| **modifient ou suppriment une migration déjà appliquée** | **`--reset` obligatoire** (la base a subi une version qui n'existe plus) |

Une PR qui modifie une migration **déjà présente dans le snapshot de départ** (donc déjà mergée) est refusée : les migrations sont forward-only.

## Garde-fous de promotion

On ne promeut que ce qui correspond **exactement** à ce qui a été mergé :

1. **Après merge seulement** (une PR validée peut encore changer ou être abandonnée).
2. **Migrations identiques** : celles appliquées à la base (nom + checksum) = celles du commit de merge. Sinon : refaire la recette.
3. **Fast-forward** : le snapshot de départ de la PR doit **encore être la tête**. Si une autre PR a été promue entre-temps, sa base ne contient pas les migrations de l'autre : on recette `main` depuis la nouvelle tête (`pnpm recette:pr main`) et on promeut celle-ci (`pnpm recette:close main --promote`).
4. **Schéma** : `prisma migrate diff` vide, et `schema.prisma` inchangé entre le commit recetté et le commit de merge.

## PR mergées sans recette, et garde-fou de merge

Une PR peut être mergée **sans pile de recette** (documentation, outillage, ou oubli). Le critère qui décide si elle concerne la recette est **vérifiable** : **touche-t-elle aux migrations ?** (`api/prisma/migrations`, `schema.prisma`, `api/prisma/verify`).

- **Détection a posteriori** : la synchronisation compare les migrations (nom + checksum) du **snapshot de tête** à celles d'**`origin/main`**. Identiques → les PR mergées sans recette sont **ignorées** (la base de recette reste valable pour le code de `main`). Différentes → la tête est **périmée** : `status` / `list` / `sync` le signalent et **`recette:pr` refuse de créer une nouvelle pile** (elle mélangerait la migration non recettée à celle de la PR suivante). Remise à niveau : `pnpm recette:pr main`, recette manuelle, `pnpm recette:close main --promote`. Pas de promotion automatique : ce serait accepter une migration de données qu'aucun humain n'a regardée.
- **Prévention avant merge** : statut de commit **`recette`**.
  - Le job CI `recette-requise` le pose sur le dernier commit de chaque PR : **success d'office** si la PR ne touche pas aux migrations, sinon **pending** (« requise : `pnpm recette:pr <n>` »).
  - `recette:pr` le passe à **success** (contrôles automatiques OK) ou **failure** sur le commit recetté. Un nouveau commit repart en **pending** : c'est le dernier commit qui doit avoir été recetté.
  - Rendu **obligatoire** dans la protection de `main` (status check requis `recette`), il **empêche de merger** une PR qui modifie les données sans recette. C'est la seule garantie « à chaque merge » ; la détection a posteriori reste le filet si la protection est contournée (admin).

## Stockage et partage

- **Local** : `.recette/` à la racine du projet (lien clair données ↔ projet), **jamais versionné** : ignoré par `.gitignore` **et** `.dockerignore` (les Dockerfiles font `COPY . .`), et la CI échoue si un fichier de `.recette/` ou un `*.dump` est suivi. Le local est un **cache de travail** : `git clean -xfd` l'efface, la référence a vocation à être distante.
- **Partagé** (phase 2) : dépôt GitHub **public** séparé `referentiel_ea-recette` — dumps en **Releases** (supprimables réellement, hors historique git, contrairement à un commit ou à Git LFS), `HEAD.json` + manifestes versionnés dans le dépôt ; la mise à jour de `HEAD.json` via l'API GitHub exige le SHA courant → **compare-and-set** : deux promotions concurrentes ne peuvent pas s'écraser. L'outil accède au stockage via une interface (`getHead`, `compareAndSetHead`, `saveSnapshot`, `deleteDump`…) : la phase 2 n'est qu'une seconde implémentation.
- **Manifeste** de chaque snapshot : parent, PR, commit recetté, commit de merge, migrations appliquées, comptages par table, version PostgreSQL, taille, contrôles.
- **Rétention** : `pnpm recette:prune` garde les **10 derniers** + les **jalons** (`pnpm recette:keep <id>`) + la tête ; supprime les dumps des autres mais **conserve leurs manifestes** (filiation lisible). Alerte si un dump dépasse **50 Mo** (un corpus de recette qui grossit est un symptôme).
- **Retour arrière** : `pnpm recette:use <id>` déplace la tête ; la recette suivante rejoue les migrations intermédiaires (test de montée multi-versions).
- **Amorçage** : `pnpm recette:init --from-volume <volume>` (ou `--empty`) crée le snapshot `0001`.

## Corpus public, recette et démo

- Le corpus est **public par conception** (aucune donnée confidentielle) : il peut servir de **base de démonstration**. Au démarrage, **la tête sert de démo** : une base à jour vaut mieux qu'une base propre mais en retard de version. Plus tard, des jalons nettoyés pourront devenir des démos dédiées.
- **Aucune donnée réelle** dans le corpus : publier le nom d'un vrai collègue ou un contrat réel est une publication de données personnelles (RGPD), pas un secret.
- **Comptes de démonstration** (quand l'authentification existera, B6) : leurs mots de passe sont publics ; ils ne doivent **jamais** permettre l'accès à un environnement exposé (refus de démarrage ou changement forcé hors recette locale). À traiter dans la tranche Authentification.

## Limites assumées

- La pertinence des contrôles dépend du corpus : un corpus pauvre fait passer les contrôles sans rien prouver.
- Montée de version uniquement (forward-only) : pas de test de retour arrière de migration.
- Les données saisies en recette deviennent permanentes et publiques une fois promues.
- Le compare-and-set local (phase 1) n'est pas atomique entre processus ; il l'est en phase 2 (API GitHub).
