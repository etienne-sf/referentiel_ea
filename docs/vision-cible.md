# Vision cible — Périmètre du Référentiel d'Architecture d'Entreprise

Ce document décrit **le périmètre complet** que l'outil vise à couvrir : la _carte du territoire_. Il est relativement stable et sert de **référence**.

La **réalisation incrémentale** (l'itinéraire) est dans [`backlog.md`](./backlog.md) : chaque item de backlog **réalise** un ou plusieurs éléments identifiés ici (**A1…A9**, **B1…B13**).

Fondé sur les référentiels établis : **ArchiMate 3** (couches Stratégie / Métier / Application / Technologie & Physique + Motivation et Mise en œuvre), **TOGAF** (domaines **BDAT**, métamodèle de contenu, traçabilité / impact / écarts), **urbanisation des SI** (couches métier / fonctionnelle / applicative / technique ; zones / quartiers / îlots), et les outils du marché (**LeanIX, Ardoq, MEGA/HOPEX**).

---

## Partie A — Le graphe : entités & relations à référencer

### A1. Motivation & Stratégie (le « pourquoi »)

- Parties prenantes, enjeux/drivers, **objectifs**, **principes d'architecture**, exigences, contraintes.
- **Capacités métier** (capability map, maturité, santé) — pivot de l'EA moderne.
- **Chaînes de valeur** (value streams) → étapes → capacités contributrices.

### A2. Métier (couche Business / couche métier)

- **Acteurs & rôles**, **organisation / unités organisationnelles** (tire l'agrégation « responsable métier de domaine »).
- **Processus métier**, activités, **événements**.
- **Fonctions métier**, **services métier**, produits.
- **Objets métier** / concepts d'information — **base du contenu des flux et des contrats d'interface** ; contrats & conventions de service (SLA).

### A3. Fonctionnel (couche d'urbanisation : zones / quartiers / îlots)

- **Blocs fonctionnels** structurant le SI (indépendants des applications).
- Services fonctionnels ; couverture processus ↔ fonction.

### A4. Applicatif (couche Application)

- **Application** (catalogue).
- **Interfaces / flux d'échange** entre applications (contenu décrit par les **objets métier**, sens, fréquence, protocole) ; les objets métier servent aussi à définir les **contrats d'interface**.
- **Composants / modules applicatifs**, **services applicatifs** (API exposées).
- **Couverture** application ↔ fonction / capacité (active heatmaps & écarts).
- Cycle de vie applicatif (statut) ; versions.

### A5. Données / Information (TOGAF Data Architecture)

- **Entités / objets de données**, modèles conceptuels.
- **Données de référence** (master data), classification (sensibilité, RGPD), **data ownership**, lineage.

### A6. Technique & Technologie (couche Technology & Physical / couche technique)

- **Produits logiciels** (niveau « éditeur » : SAP, Salesforce…) & technologies/stacks.
- **Nœuds, serveurs, environnements** (prod, recette…), services cloud.
- **Sites / localisations**, réseaux.
- **Déploiements** : application ↔ nœud technique.

### A7. Mise en œuvre & migration (TOGAF ADM / ArchiMate Implementation)

- **Projets / programmes**, initiatives.
- **Roadmap**, plans de transition **AS-IS / TO-BE**, jalons (plateaux), écarts (gaps).
- Lien projet ↔ applications / capacités impactées.

### A8. Coût & finance (APM)

- **Coûts / TCO** par application, **unités budgétaires** (cf. `CONTEXT.md`), contrats / licences fournisseurs.
- Rationalisation : redondances fonctionnelles, candidats au décommissionnement.

### A9. Sécurité, risque & conformité (GRC)

- **Risques**, contrôles, conformité (RGPD…), **criticité**, classification, continuité d'activité.

---

## Partie B — Capacités transverses de l'outil

- **B1. Moteur de graphe & relations typées** — tout est relié ; fondation de l'analyse.
- **B2. Cartographies & visualisations** — vues par couche, diagrammes de flux, **heatmaps** (criticité, dette, couverture), **matrices** (application × capacité, application × donnée), graphes interactifs.
- **B3. Analyse d'impact & d'écarts** — « si je décommissionne X, qu'est-ce qui casse ? », gap analysis AS-IS/TO-BE.
- **B4. Cycle de vie & dimension temporelle** — états dans le temps, plateaux, vue « à une date ».
- **B5. Gouvernance & qualité des données** — complétude, ownership, revue périodique, workflows de validation, **historique/audit**. **Aucune suppression physique** : suppression logique uniquement (`docs/adr/0010`). **Règles de vérification du modèle** (cohérence — ex. interdire une relation entre un objet actif et un objet retiré), centralisées plutôt qu'en dur dans les IHM.
- **B6. Habilitations (RBAC)** — rôles d'accès différenciés.
- **B7. Import / export & intégrations** — import Excel/CSV, connecteurs (CMDB, cloud, SAP, découverte), **API** (GraphQL), export (Excel, **ArchiMate Open Exchange Format**, diagrammes).
- **B8. Recherche & requêtage** — recherche transverse, requêtes sur le graphe, filtres.
- **B9. Tableaux de bord & reporting** — parc, dette technique, couverture des capacités, coûts.
- **B10. Collaboration** — commentaires, notifications, campagnes de mise à jour (crowdsourcing).
- **B11. Standards & interopérabilité** — alignement métamodèle ArchiMate / TOGAF, formats d'échange.
- **B12. Documentation utilisateur** — guide décrivant l'existant, complété au fil des slices ; à terme, documentation rattachée aux éléments du référentiel.
- **B13. i18n** (français).
