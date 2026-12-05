# Gouvernance des dépendances (anti-slopsquatting)

Le code est généré par une IA, et le porteur ne maîtrise pas assez JS/npm pour faire la revue cybersécurité des nouvelles dépendances. Le risque supply-chain (slopsquatting / hallucination de packages, malwares fraîchement publiés) doit donc être contrôlé **automatiquement par le harnais**, jamais par la vigilance humaine. Défense en profondeur, aucune couche unique.

## Les couches

0. **Interception à la génération** : un hook Claude Code `PreToolUse` sur Bash détecte toute commande d'installation (`pnpm add …`) et la passe à un script de vérification. Posture **bloquante** (`deny`) : l'installation est empêchée tant qu'un package ne passe pas les critères.
1. **Vérifications du script** (heuristiques, sans expertise) : le package existe sur le registre (tue l'hallucination) ; **âge ≥ 15 jours** (cooldown, tue les malwares récents) ; téléchargements hebdo, dépôt source, mainteneurs, date de publication.
2. **Durcissement install** : pnpm + lockfile commité. pnpm 10+ **bloque par défaut** les scripts de lifecycle des dépendances (autorisation explicite via `pnpm approve-builds`) → pas besoin de `--ignore-scripts`. Cooldown natif `minimumReleaseAge` réglé à **21600 min (15 j)** dans `pnpm-workspace.yaml`.
3. **Filet CI** : Socket.dev (analyse comportementale) + OSV-Scanner + `pnpm audit` + `--frozen-lockfile` ; la PR échoue sur dépendance suspecte.
4. **Mises à jour** : Renovate avec cooldown (`minimumReleaseAge`), montées groupées, gated par la CI.

## Paramètres

- Posture du hook : **bloquante**. Cooldown : **15 jours** (ajustable si besoin).

## Exception de sécurité (ajout 2026-12-04)

Le cooldown protège contre les versions **fraîchement publiées** ; il ne doit pas **bloquer un correctif de sécurité**. Quand un advisory (high/critical) touche une dépendance et que la version corrigée n'a pas encore passé le cooldown :

- exception **ciblée** dans `minimumReleaseAgeExclude` (`pnpm-workspace.yaml`) : **version exacte** uniquement (`paquet@x.y.z`), jamais un paquet entier ;
- **tracée** : commentaire avec l'advisory, la date de publication du correctif et la date d'ajout ;
- **temporaire** : `tools/check-cooldown-exceptions.mjs` (CI, job `securite`) échoue si une exception ne vise pas une version exacte ou si la version a passé le cooldown — l'exception doit alors être retirée ;
- **jugée** : on vérifie que la version vient du dépôt et des mainteneurs habituels du paquet (pas d'exception pour un paquet inconnu : le risque de slopsquatting est maximal précisément là).

Le hook `dep-gate` n'intercepte pas `pnpm update` (seuls `add`/`install`) : les montées passent par le cooldown natif de pnpm et donc par ce mécanisme d'exception.

## Limites assumées

- Ne couvre pas la **compromission d'un package légitime établi** (vraie attaque supply-chain, hors slopsquatting) : atténuée par pinning + cooldown + analyse comportementale Socket, jamais nulle.
- **Socket.dev** envoie la liste des dépendances à un tiers (SaaS) ; alternative 100 % locale = OSV-Scanner seul, moins puissant.
- Le cooldown interdit d'adopter une lib publiée il y a moins de 15 jours — c'est le but, à assumer.
- Confirmé (pnpm 11) : `minimumReleaseAge` en minutes (défaut 1440), réglé à 21600 (15 j) ; lifecycle scripts des dépendances bloqués par défaut. Renovate supporte aussi le cooldown.
- Implémentation : hook `PreToolUse` dans `.claude/settings.json` exécutant `tools/dep-gate.mjs` (matcher `Bash|PowerShell`), avec allowlist `tools/dep-allowlist.json`.
