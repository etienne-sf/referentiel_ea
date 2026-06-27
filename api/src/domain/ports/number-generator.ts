/** Génère le `number` fonctionnel d'une entité (préfixe + séquence), cf. ADR 0011. */
export interface NumberGenerator {
  next(prefix: string): Promise<string>;
}
