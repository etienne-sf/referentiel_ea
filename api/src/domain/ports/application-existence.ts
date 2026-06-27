/** Vérifie l'existence d'une application (agrégat séparé) pour la couverture. */
export interface ApplicationExistence {
  exists(applicationId: string): Promise<boolean>;
}
