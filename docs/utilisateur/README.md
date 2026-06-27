# Documentation utilisateur — Référentiel d'Architecture d'Entreprise

Cette documentation décrit l'usage de l'outil **tel qu'il existe aujourd'hui**. Elle est **complétée au fur et à mesure** des évolutions (un chapitre par domaine livré).

## Sommaire

- [Catalogue des applications](./catalogue-des-applications.md)
- [Capacités métier](./capacites-metier.md)

## Accès à l'outil

L'application se lance via Docker (voir `README.md` à la racine) :

```
docker compose up -d --build
```

- **IHM** : http://localhost:8080
- **API GraphQL** : http://localhost:4000/graphql

> Note : certains libellés de l'interface sont encore en anglais (Create, Save, …). La traduction française est prévue (voir `docs/backlog.md`).
