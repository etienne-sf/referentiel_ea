export const STATUTS = [
  'En projet',
  'En service',
  'En décommissionnement',
  'Décommissionnée',
] as const;
export type StatutCycleDeVie = (typeof STATUTS)[number];

export const CRITICITES = ['Critique', 'Importante', 'Standard'] as const;
export type CriticiteMetier = (typeof CRITICITES)[number];

export const NOMBRES_UTILISATEURS = ['1–10', '11–100', '101–1 000', '> 1 000'] as const;
export type NombreUtilisateurs = (typeof NOMBRES_UTILISATEURS)[number];

export interface Application {
  readonly id: string;
  readonly number: string;
  readonly nom: string;
  readonly statut: StatutCycleDeVie;
  readonly responsableMetier: string;
  readonly descriptionCourte?: string;
  readonly criticiteMetier?: CriticiteMetier;
  readonly techno?: string;
  readonly nombreUtilisateurs?: NombreUtilisateurs;
  readonly urlProd?: string;
  readonly chefDeProjet?: string;
  readonly sysModCount: number;
}
