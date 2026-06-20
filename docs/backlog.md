# Backlog & vision cible — Référentiel d'Architecture d'Entreprise

Vision : référencer **l'ensemble des sujets de l'architecture d'un SI**, comme un graphe relié (applications, capacités, processus, interfaces, données, technique, projets, coûts, risques).

Ce backlog s'appuie sur les référentiels établis :

- **ArchiMate 3** — couches Stratégie / Métier / Application / Technologie & Physique, plus les transverses Motivation et Mise en œuvre & migration.
- **TOGAF** — domaines **BDAT** (Business, Data, Application, Technology), métamodèle de contenu, dépôt d'architecture, traçabilité / analyse d'impact / analyse d'écarts.
- **Urbanisation des SI** — couches métier / fonctionnelle / applicative / technique, découpage zones / quartiers / îlots.
- **Outils du marché** (LeanIX, Ardoq, MEGA/HOPEX) — gestion de portefeuille applicatif (APM), cartographie de capacités, scoring de cycle de vie, heatmaps, roadmaps, coûts/TCO, intégrations.

> Légende : ✅ livré · 🎯 prochaine priorité · ⏳ plus tard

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

### A4. Applicatif (couche Application) — **où nous sommes**

- **Application** ✅ (catalogue, slice 1).
- **Interfaces / flux d'échange** entre applications (contenu décrit par les **objets métier**, sens, fréquence, protocole) ; les objets métier servent aussi à définir les **contrats d'interface**.
- **Composants / modules applicatifs**, **services applicatifs** (API exposées).
- **Couverture** application ↔ fonction / capacité (active heatmaps & écarts).
- Cycle de vie applicatif ✅ (statut) ; versions.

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

- **Coûts / TCO** par application, **unités budgétaires** (déjà identifié dans `CONTEXT.md`), contrats / licences fournisseurs.
- Rationalisation : redondances fonctionnelles, candidats au décommissionnement.

### A9. Sécurité, risque & conformité (GRC)

- **Risques**, contrôles, conformité (RGPD…), **criticité** ✅, classification, continuité d'activité.

---

## Partie B — Capacités transverses de l'outil

- **Moteur de graphe & relations typées** — tout est relié ; fondation de l'analyse.
- **Cartographies & visualisations** — vues par couche (métier/fonctionnel/applicatif/technique), diagrammes de flux, **heatmaps** (criticité, dette technique, couverture des capacités), **matrices** (ex. application × capacité, application × donnée), graphes interactifs.
- **Analyse d'impact & d'écarts** — « si je décommissionne X, qu'est-ce qui casse ? », gap analysis AS-IS/TO-BE.
- **Cycle de vie & dimension temporelle** — états dans le temps, plateaux, vue « à une date ».
- **Gouvernance & qualité des données** — complétude des fiches, ownership, revue périodique, workflows de validation, **historique/audit** (qui a changé quoi, versioning). **Aucune suppression physique** : suppression logique uniquement (`docs/adr/0010`).
- **Habilitations (RBAC)** — rôles d'accès différenciés (déjà identifié, slice futur).
- **Import / export & intégrations** — import Excel/CSV (amorçage), connecteurs (CMDB, cloud, SAP, découverte), **API** (GraphQL ✅), export (Excel, **ArchiMate Open Exchange Format**, diagrammes).
- **Recherche & requêtage** — recherche transverse, requêtes sur le graphe, filtres.
- **Tableaux de bord & reporting** — indicateurs de parc, dette technique, couverture des capacités, coûts.
- **Collaboration** — commentaires, notifications, campagnes de mise à jour (crowdsourcing des fiches).
- **Standards & interopérabilité** — alignement métamodèle ArchiMate / TOGAF, formats d'échange.
- **Documentation utilisateur** — guide décrivant **l'existant**, complété **au fur et à mesure** des slices ; à terme, possibilité de rattacher de la documentation aux éléments du référentiel.
- **i18n** (français).

---

## Partie C — Trajectoire proposée (slices)

Chaque slice ajoute un morceau du graphe **et** la valeur d'usage associée, en respectant la méthode incrémentale.

| Slice | Contenu                                                                                            | Pourquoi cet ordre                              |
| ----- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1 ✅  | **Application** (catalogue, CRD + édition ; décommissionnement via le statut)                      | quick win, fondation du graphe                  |
| ✅    | **Cohérence ADR 0010** : retrait du bouton « Supprimer » (suppression physique interdite)          | fait (PR #3)                                    |
| 🎯    | **Documentation utilisateur** (démarrage) — décrit l'existant, complétée à chaque slice            | tracer l'usage dès maintenant                   |
| 2     | **Interfaces / flux** entre applications (contenu décrit par les objets métier)                    | 1ʳᵉ relation → 1ʳᵉ **cartographie applicative** |
| 3     | **Objets métier** — base du **contenu des flux** et des **contrats d'interface**                   | socle sémantique des échanges                   |
| 4     | **Capacités métier** + lien application ↔ capacité                                                 | couverture & écarts (objectif annoncé)          |
| 5     | **Acteurs & organisation**                                                                         | agrégation des responsables (objectif annoncé)  |
| 6     | **Processus métier / chaînes de valeur**                                                           | complète la couche métier                       |
| 7     | **Authentification / habilitations (RBAC)**                                                        | après plusieurs domaines (décision prise)       |
| ⏳    | Technique & déploiements · Données · Projets & roadmap · Coûts/TCO · GRC                           | reste du graphe                                 |
| ⏳    | Capacités outil transverses : visualisations/heatmaps, analyse d'impact, import/export, dashboards | montent en puissance                            |

### Principes de séquencement

- **Le graphe avant les vues** : d'abord les entités et relations, puis les cartographies/heatmaps qui les exploitent.
- **Chaque relation débloque une analyse** : interfaces → carto applicative ; capacités → couverture/écarts ; projets → roadmap/impact.
- L'**IHM dédiée** (visualisations de graphe) attendra une cible stable (cf. `docs/adr/0005`).
