/** Erreur de validation métier : rassemble une ou plusieurs violations des règles du domaine. */
export class ErreurValidation extends Error {
  readonly violations: readonly string[];

  constructor(violations: readonly string[]) {
    super(violations.join(' ; '));
    this.name = 'ErreurValidation';
    this.violations = violations;
  }
}
