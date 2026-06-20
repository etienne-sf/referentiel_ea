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
  async getList(
    _resource: string,
    params: {
      pagination?: { page: number; perPage: number };
      sort?: { field: string; order: 'ASC' | 'DESC' };
    },
  ) {
    const data = await gql<{ applications: Record<string, unknown>[] }>(
      `{ applications { ${CHAMPS} } }`,
    );
    let liste = [...data.applications];

    const sort = params.sort;
    if (sort?.field) {
      const sens = sort.order === 'DESC' ? -1 : 1;
      liste.sort(
        (a, b) => String(a[sort.field] ?? '').localeCompare(String(b[sort.field] ?? '')) * sens,
      );
    }

    const total = liste.length;
    const pagination = params.pagination;
    if (pagination) {
      const debut = (pagination.page - 1) * pagination.perPage;
      liste = liste.slice(debut, debut + pagination.perPage);
    }

    return { data: liste, total };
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
  // Suppression physique interdite (ADR 0010) : on décommissionne via le statut.
  delete: () =>
    Promise.reject(
      new Error('Suppression physique interdite (ADR 0010) : décommissionner via le statut.'),
    ),
  deleteMany: () =>
    Promise.reject(
      new Error('Suppression physique interdite (ADR 0010) : décommissionner via le statut.'),
    ),
} as unknown as DataProvider;
