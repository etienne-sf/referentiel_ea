// Listes fermées dupliquées comme AIDES À LA SAISIE uniquement (ADR 0006).
// La validation fait autorité côté serveur ; ces choix ne sont qu'un confort d'IHM.
export const STATUTS = [
  'En projet',
  'En service',
  'En décommissionnement',
  'Décommissionnée',
] as const;
export const CRITICITES = ['Critique', 'Importante', 'Standard'] as const;
export const NOMBRES_UTILISATEURS = ['1–10', '11–100', '101–1 000', '> 1 000'] as const;

export const choix = (valeurs: readonly string[]) => valeurs.map((v) => ({ id: v, name: v }));
