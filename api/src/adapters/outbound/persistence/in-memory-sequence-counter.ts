import type { SequenceCounter } from '../../../domain/ports/sequence-counter.js';

/** Compteur en mémoire : un entier par scope, démarrant à 1 (cf. ADR 0011). */
export class InMemorySequenceCounter implements SequenceCounter {
  readonly #counters = new Map<string, number>();

  async next(scope: string): Promise<number> {
    const value = (this.#counters.get(scope) ?? 0) + 1;
    this.#counters.set(scope, value);
    return value;
  }
}
