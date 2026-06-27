# Référentiel d'Architecture d'Entreprise

Référentiel destiné à enregistrer l'ensemble des informations du Système d'Information (applications, processus, chaînes de valeur, interfaces, capacités métier…). Le premier périmètre livré est le **catalogue des applications**.

## Language

**Application**:
Une application _logique métier_ : un système nommé, perçu par le métier, qui rend un ensemble cohérent de fonctions, indépendamment de son déploiement et du produit logiciel sous-jacent. Son identité suit l'**unité fonctionnelle**, opérationnalisée par le test du « remplaçable indépendamment » : c'est le plus petit ensemble de fonctions qu'un responsable métier reconnaîtrait comme « son » application et pourrait faire remplacer sans toucher au reste. (Ex. : « SAP » servant Finance, RH et Logistique = 3 applications.)
_Avoid_: Produit logiciel (niveau éditeur, ex. « SAP »), Composant applicatif (brique déployable ArchiMate), Instance déployée (installation dans un environnement), Unité budgétaire (objet de coût).

**Unité budgétaire**:
Découpage des applications selon l'axe du coût (ligne budgétaire / objet de TCO). Axe secondaire, many-to-many avec l'application logique. Hors périmètre v1, mais conservé en tête : en cas d'écart, le budgétaire est réconcilié sur le logique, jamais l'inverse.
_Avoid_: utiliser ce découpage comme axe d'identité du catalogue.

**Capacité métier**:
Ce que l'organisation **est capable de faire**, de façon **stable** et indépendante du _comment_ (processus), du _qui_ (organisation/acteurs) et du _avec quoi_ (applications). Se nomme par un **nom** — objet métier + activité nominalisée (ex. « Gestion des commandes »), **pas un verbe** (réservé aux processus) — et répond à « que sait-on faire ? ». **Pivot de l'architecture métier** (alignement LeanIX). La **carte des capacités** vise à **couvrir toute l'entreprise**. La confrontation application ↔ capacité fait apparaître la **couverture** et les **écarts**.
_Avoid_: « Fonction métier » comme entité distincte (la capacité est le pivot) ; confondre avec « Processus » (le _comment_).

**Responsabilité**:
Le fait pour un acteur de tenir un rôle métier sur une application, classé sur l'axe métier / SI. Le jeu de responsabilités est extensible ; en v1 il se limite à **Responsable métier** (côté métier, obligatoire, un seul) et **Chef de projet** (côté SI, optionnel). D'autres rôles viendront (ex. Architecte). En v1, une responsabilité est un champ structuré porté par l'application (nom de l'acteur), pas une référence vers une entité Acteur.
_Avoid_: « Rôle » (réservé à l'Habilitation), « Acteur » comme entité (hors v1).

**Habilitation**:
Le droit d'accès d'un utilisateur dans l'outil (ex. administrateur, lecture seule). Concept de sécurité/RBAC, sans rapport avec la Responsabilité. Hors périmètre v1.
_Avoid_: « Rôle » employé seul (ambigu avec Responsabilité).
