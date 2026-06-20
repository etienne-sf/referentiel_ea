import type { DataProvider } from 'react-admin';

const ENDPOINT = (import.meta.env.VITE_API_URL as string | undefined) ?? '/graphql';

const CHAMPS = `id nom statut responsableMetier descriptionCourte criticiteMetier techno nombreUtilisateurs urlProd chefDeProjet`;

async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const reponse = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await reponse.json();
  if (json.errors) {
    throw new Error(json.errors[0]?.message ?? 'Erreur GraphQL');
  }
  return json.data;
}

const CHAMPS_SAISISSABLES = [
  'nom',
  'responsableMetier',
  'statut',
  'descriptionCourte',
  'criticiteMetier',
  'techno',
  'nombreUtilisateurs',
  'urlProd',
  'chefDeProjet',
];

function nettoyerEntree(data: Record<string, unknown>): Record<string, unknown> {
  const entree: Record<string, unknown> = {};
  for (const champ of CHAMPS_SAISISSABLES) {
    const valeur = data[champ];
    if (valeur !== undefined && valeur !== null && valeur !== '') {
      entree[champ] = valeur;
    }
  }
  return entree;
}

const nonDisponible = (operation: string) => (): Promise<never> =>
  Promise.reject(new Error(`Opération « ${operation} » non disponible dans cette tranche.`));

export const dataProvider = {
  async getList() {
    const data = await gql<{ applications: unknown[] }>(`{ applications { ${CHAMPS} } }`);
    return { data: data.applications, total: data.applications.length };
  },
  async getOne(_resource: string, params: { id: unknown }) {
    const data = await gql<{ applicationParId: unknown }>(
      `query($id: ID!) { applicationParId(id: $id) { ${CHAMPS} } }`,
      { id: params.id },
    );
    return { data: data.applicationParId };
  },
  async create(_resource: string, params: { data: Record<string, unknown> }) {
    const data = await gql<{ creerApplication: unknown }>(
      `mutation($input: ApplicationInput!) { creerApplication(input: $input) { ${CHAMPS} } }`,
      { input: nettoyerEntree(params.data) },
    );
    return { data: data.creerApplication };
  },
  async update(_resource: string, params: { id: unknown; data: Record<string, unknown> }) {
    const data = await gql<{ modifierApplication: unknown }>(
      `mutation($id: ID!, $input: ApplicationInput!) { modifierApplication(id: $id, input: $input) { ${CHAMPS} } }`,
      { id: params.id, input: nettoyerEntree(params.data) },
    );
    return { data: data.modifierApplication };
  },
  getMany: nonDisponible('getMany'),
  getManyReference: nonDisponible('getManyReference'),
  updateMany: nonDisponible('updateMany'),
  delete: nonDisponible('delete'),
  deleteMany: nonDisponible('deleteMany'),
} as unknown as DataProvider;
