# Acteurs non modélisés en entité en v1

Les responsabilités métier/SI d'une application (responsable métier, architecte, chef de projet) sont enregistrées comme **champs structurés** portés par l'application, et non comme des références vers une entité Acteur dédiée. On ne modélise ni les acteurs ni l'organisation de l'entreprise en v1.

## Pourquoi

- L'objectif d'agrégation évoqué (« responsable métier de domaine » consolidant les responsables d'applications) suppose une entité Domaine **et** la hiérarchie organisationnelle de l'entreprise. Tant que celles-ci n'existent pas, une entité Acteur ne livrerait **aucune** agrégation exploitable en v1 : on paierait la complexité sans le bénéfice.
- L'organisation de l'entreprise est un sujet lourd et à fort impact ; il sera tiré naturellement par le travail futur sur les capacités métier.
- On reste donc à la seule dichotomie **métier / SI**, suffisante pour le quick win.

## Conséquence à surveiller

Les responsabilités étant saisies en champ structuré (nom en texte), le passage futur à une entité Acteur imposera une migration texte → références. Coût borné tant que le volume d'applications saisies avant ce slice reste modeste.
