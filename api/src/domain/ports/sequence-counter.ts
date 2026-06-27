/**
 * Compteur de séquence par « scope », cf. ADR 0011.
 * - linéaire : scope = préfixe (ex. « APP ») → 1, 2, 3…
 * - hiérarchique : scope = préfixe (racines) ou sys_id du parent (enfants).
 */
export interface SequenceCounter {
  next(scope: string): Promise<number>;
}
