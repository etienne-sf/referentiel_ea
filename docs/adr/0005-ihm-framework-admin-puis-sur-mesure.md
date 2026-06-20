# IHM : framework d'admin pour le MVP, sur-mesure plus tard

Le v1 est du CRUD + liste sur une seule entité. Plutôt qu'une IHM sur mesure, on utilise un **framework d'admin data** qui génère liste/formulaires/fiche à partir d'un data provider GraphQL.

Décision : **React-Admin** sur **React + Vite**, requêtes typées via **graphql-codegen** (le garde-fou de types va jusqu'au front). L'**IHM sur mesure est reportée** : elle ne sera stable qu'une fois la **vision d'architecture cible** posée (le graphe complet du référentiel) ; la construire trop tôt imposerait de la refaire.

## Pourquoi React-Admin (vs Refine)

- Le plus « batteries incluses » → chemin le plus court vers le CRUD (objectif : simplifier le MVP).
- Plus gros corpus d'entraînement parmi les frameworks d'admin → code généré par IA plus fiable (critère « risque code IA »).
- Data providers GraphQL matures.

## Conséquence à surveiller

React-Admin impose ses conventions (router, layout, MUI) → une part de « magie », un peu moins supervisable, et un lock-in. Accepté car l'IHM sur-mesure (visualisations de graphe) sera un chantier **séparé** construit à côté, pas une graduation incrémentale dans React-Admin. Si l'absence de lock-in / la graduation incrémentale devenaient prioritaires, Refine (headless) serait le meilleur choix.
