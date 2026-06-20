export type StatutCycleDeVie =
  | 'En projet'
  | 'En service'
  | 'En décommissionnement'
  | 'Décommissionnée';

export interface Application {
  readonly id: string;
  readonly nom: string;
  readonly statut: StatutCycleDeVie;
  readonly responsableMetier: string;
}
