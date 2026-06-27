import type { Application } from '../../../domain/application.js';
import type { ApplicationRepository } from '../../../domain/ports/application-repository.js';
import type { ListQuery, Page } from '../../../domain/ports/list-query.js';
import { applyListQuery } from './in-memory-list-query.js';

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

  async page(query: ListQuery): Promise<Page<Application>> {
    return applyListQuery(
      [...this.#parId.values()],
      query,
      (application, field) => (application as unknown as Record<string, unknown>)[field],
    );
  }
}
