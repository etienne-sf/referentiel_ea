import type { Application } from '../../../domain/application.js';
import type { ApplicationRepository } from '../../../domain/ports/application-repository.js';

export class RepositoryApplicationsEnMemoire implements ApplicationRepository {
  readonly #parId = new Map<string, Application>();

  async enregistrer(application: Application): Promise<void> {
    this.#parId.set(application.id, application);
  }

  async mettreAJour(application: Application): Promise<void> {
    this.#parId.set(application.id, application);
  }

  async parId(id: string): Promise<Application | undefined> {
    return this.#parId.get(id);
  }

  async tous(): Promise<readonly Application[]> {
    return [...this.#parId.values()];
  }
}
