# Modèle d'identité de l'« Application »

Le terme « Application » est ambigu (produit logiciel, application logique métier, composant ArchiMate, instance déployée, unité budgétaire). Nous modélisons l'entité du catalogue au niveau **application logique métier** : un système nommé, perçu par le métier, indépendant du déploiement et du produit sous-jacent.

L'identité suit l'**unité fonctionnelle**, opérationnalisée par le test « remplaçable indépendamment par un responsable métier ». Ainsi « SAP » servant 3 directions = 3 applications distinctes (le lien vers le produit commun sera modélisé plus tard).

L'axe **budgétaire** (unité budgétaire / objet de coût) est un axe secondaire : en cas d'écart avec le découpage logique, le budgétaire est réconcilié sur le logique, jamais l'inverse. Le logique est l'axe d'identité de référence.

## Pourquoi ce choix

- Le niveau logique est celui qui porte la valeur d'une cartographie applicative (parle au métier et aux décideurs) et reste stable quand les déploiements et composants techniques changent.
- Un référentiel a besoin d'un **seul** axe d'identité de référence, sinon le catalogue dérive et devient ininterprétable (certains y mettent des produits, d'autres des instances ou des lignes budgétaires).
- Les autres niveaux (produit, composant, instance, budget) pourront se raccrocher à l'application logique sans la remettre en cause.

## Conséquence à surveiller

Le critère « unité fonctionnelle » comporte une part de jugement. Le test « remplaçable indépendamment » le rend plus objectif mais ne l'élimine pas ; la confrontation future à la grille des capacités métier servira à corriger les dérives.
