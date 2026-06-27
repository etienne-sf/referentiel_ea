import type { Application } from '../application.js';
import type { ListQuery, Page } from './list-query.js';

export interface ApplicationRepository {
  enregistrer(application: Application): Promise<void>;
  mettreAJour(application: Application): Promise<void>;
  parId(id: string): Promise<Application | undefined>;
  tous(): Promise<readonly Application[]>;
  /** Page triée/filtrée/paginée côté base (socle technique, ADR 0013). */
  page(query: ListQuery): Promise<Page<Application>>;
}
