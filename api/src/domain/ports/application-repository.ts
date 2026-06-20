import type { Application } from '../application.js';

export interface ApplicationRepository {
  enregistrer(application: Application): Promise<void>;
  mettreAJour(application: Application): Promise<void>;
  parId(id: string): Promise<Application | undefined>;
  tous(): Promise<readonly Application[]>;
}
