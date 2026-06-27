import type { NumberGenerator } from '../../../domain/ports/number-generator.js';

const SEQUENCE_WIDTH = 6;

/** Générateur en mémoire : un compteur par préfixe, démarrant à 1 (cf. ADR 0011). */
export class InMemoryNumberGenerator implements NumberGenerator {
  readonly #counters = new Map<string, number>();

  async next(prefix: string): Promise<string> {
    const value = (this.#counters.get(prefix) ?? 0) + 1;
    this.#counters.set(prefix, value);
    return `${prefix}${String(value).padStart(SEQUENCE_WIDTH, '0')}`;
  }
}
