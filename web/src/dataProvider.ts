import type { DataProvider } from 'react-admin';

const ENDPOINT = (import.meta.env.VITE_API_URL as string | undefined) ?? '/graphql';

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

interface ListParams {
  pagination?: { page: number; perPage: number };
  sort?: { field: string; order: 'ASC' | 'DESC' };
}

function paginate(list: Record<string, unknown>[], params: ListParams) {
  let result = [...list];
  const sort = params.sort;
  if (sort?.field) {
    const sens = sort.order === 'DESC' ? -1 : 1;
    result.sort(
      (a, b) => String(a[sort.field] ?? '').localeCompare(String(b[sort.field] ?? '')) * sens,
    );
  }
  const total = result.length;
  const pagination = params.pagination;
  if (pagination) {
    const debut = (pagination.page - 1) * pagination.perPage;
    result = result.slice(debut, debut + pagination.perPage);
  }
  return { data: result, total };
}

function keepFilled(data: Record<string, unknown>, fields: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of fields) {
    const value = data[field];
    if (value !== undefined && value !== null && value !== '') out[field] = value;
  }
  return out;
}

// --- Applications (schéma GraphQL français) ---
const APPLICATION_FIELDS = `id number nom statut responsableMetier descriptionCourte criticiteMetier techno nombreUtilisateurs urlProd chefDeProjet`;
const APPLICATION_INPUT_FIELDS = [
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

// --- Capacités (schéma GraphQL anglais ; id React-Admin = sysId) ---
const CAPABILITY_FIELDS = `sysId number name description parentId parentName sysModCount`;
const CAPABILITY_INPUT_FIELDS = ['name', 'description', 'parentId'];

function toCapabilityRecord(capability: Record<string, unknown>): Record<string, unknown> {
  return { ...capability, id: capability['sysId'] };
}

const forbidden = (message: string) => (): Promise<never> => Promise.reject(new Error(message));

export const dataProvider = {
  async getList(resource: string, params: ListParams) {
    if (resource === 'applications') {
      const p = params as unknown as {
        pagination: { page: number; perPage: number };
        sort?: { field: string; order: 'ASC' | 'DESC' }[];
        filter?: { field: string; operator: string; value?: string }[];
      };
      const data = await gql<{
        applicationsPage: { items: Record<string, unknown>[]; total: number };
      }>(
        `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
           applicationsPage(pagination: $p, sort: $s, filter: $f) { items { ${APPLICATION_FIELDS} } total }
         }`,
        { p: p.pagination, s: p.sort ?? [], f: p.filter ?? [] },
      );
      return { data: data.applicationsPage.items, total: data.applicationsPage.total };
    }
    // Contrat riche du composant de liste (tri multiple + critères) → page côté base.
    // Sinon (ReferenceInput du parent…) : contrat React-Admin, liste complète.
    if (resource === 'capabilities' && Array.isArray((params as { sort?: unknown }).sort)) {
      const p = params as unknown as {
        pagination: { page: number; perPage: number };
        sort: { field: string; order: 'ASC' | 'DESC' }[];
        filter?: { field: string; operator: string; value?: string }[];
      };
      const data = await gql<{
        capabilitiesPage: { items: Record<string, unknown>[]; total: number };
      }>(
        `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
           capabilitiesPage(pagination: $p, sort: $s, filter: $f) { items { ${CAPABILITY_FIELDS} } total }
         }`,
        { p: p.pagination, s: p.sort, f: p.filter ?? [] },
      );
      return {
        data: data.capabilitiesPage.items.map(toCapabilityRecord),
        total: data.capabilitiesPage.total,
      };
    }
    if (resource === 'capabilities') {
      const data = await gql<{ capabilities: Record<string, unknown>[] }>(
        `{ capabilities { ${CAPABILITY_FIELDS} } }`,
      );
      return paginate(data.capabilities.map(toCapabilityRecord), params);
    }
    if (resource === 'coverage') {
      const p = params as unknown as {
        pagination: { page: number; perPage: number };
        sort?: { field: string; order: 'ASC' | 'DESC' }[];
        filter?: { field: string; operator: string; value?: string }[];
      };
      const data = await gql<{
        coveragePage: {
          items: { capability: Record<string, unknown>; applicationCount: number; gap: boolean }[];
          total: number;
        };
      }>(
        `query ($p: PaginationInput!, $s: [SortItemInput!], $f: [FilterConditionInput!]) {
           coveragePage(pagination: $p, sort: $s, filter: $f) {
             items { capability { sysId number name } applicationCount gap } total
           }
         }`,
        { p: p.pagination, s: p.sort ?? [], f: p.filter ?? [] },
      );
      return {
        data: data.coveragePage.items.map((entry) => ({
          id: entry.capability['sysId'],
          number: entry.capability['number'],
          name: entry.capability['name'],
          applicationCount: entry.applicationCount,
          gap: entry.gap ? 'Oui' : 'Non',
        })),
        total: data.coveragePage.total,
      };
    }
    throw new Error(`Ressource inconnue: ${resource}`);
  },

  async getOne(resource: string, params: { id: unknown }) {
    if (resource === 'applications') {
      const data = await gql<{ applicationParId: unknown }>(
        `query($id: ID!) { applicationParId(id: $id) { ${APPLICATION_FIELDS} } }`,
        { id: params.id },
      );
      return { data: data.applicationParId };
    }
    if (resource === 'capabilities') {
      const data = await gql<{ capabilityById: Record<string, unknown> | null }>(
        `query($id: ID!) { capabilityById(sysId: $id) { ${CAPABILITY_FIELDS} } }`,
        { id: params.id },
      );
      return { data: data.capabilityById ? toCapabilityRecord(data.capabilityById) : null };
    }
    throw new Error(`getOne non disponible pour: ${resource}`);
  },

  async getMany(resource: string, params: { ids: unknown[] }) {
    const ids = new Set(params.ids.map(String));
    if (resource === 'applications') {
      const data = await gql<{ applications: Record<string, unknown>[] }>(
        `{ applications { ${APPLICATION_FIELDS} } }`,
      );
      return { data: data.applications.filter((a) => ids.has(String(a['id']))) };
    }
    if (resource === 'capabilities') {
      const data = await gql<{ capabilities: Record<string, unknown>[] }>(
        `{ capabilities { ${CAPABILITY_FIELDS} } }`,
      );
      return {
        data: data.capabilities.map(toCapabilityRecord).filter((c) => ids.has(String(c['id']))),
      };
    }
    throw new Error(`getMany non disponible pour: ${resource}`);
  },

  async create(resource: string, params: { data: Record<string, unknown> }) {
    if (resource === 'applications') {
      const data = await gql<{ creerApplication: unknown }>(
        `mutation($input: ApplicationInput!) { creerApplication(input: $input) { ${APPLICATION_FIELDS} } }`,
        { input: keepFilled(params.data, APPLICATION_INPUT_FIELDS) },
      );
      return { data: data.creerApplication };
    }
    if (resource === 'capabilities') {
      const data = await gql<{ createCapability: Record<string, unknown> }>(
        `mutation($input: CapabilityInput!) { createCapability(input: $input) { ${CAPABILITY_FIELDS} } }`,
        { input: keepFilled(params.data, CAPABILITY_INPUT_FIELDS) },
      );
      return { data: toCapabilityRecord(data.createCapability) };
    }
    throw new Error(`create non disponible pour: ${resource}`);
  },

  async update(resource: string, params: { id: unknown; data: Record<string, unknown> }) {
    if (resource === 'applications') {
      const data = await gql<{ modifierApplication: unknown }>(
        `mutation($id: ID!, $input: ApplicationInput!) { modifierApplication(id: $id, input: $input) { ${APPLICATION_FIELDS} } }`,
        { id: params.id, input: keepFilled(params.data, APPLICATION_INPUT_FIELDS) },
      );
      return { data: data.modifierApplication };
    }
    if (resource === 'capabilities') {
      const data = await gql<{ updateCapability: Record<string, unknown> }>(
        `mutation($id: ID!, $input: CapabilityInput!) { updateCapability(sysId: $id, input: $input) { ${CAPABILITY_FIELDS} } }`,
        { id: params.id, input: keepFilled(params.data, CAPABILITY_INPUT_FIELDS) },
      );
      return { data: toCapabilityRecord(data.updateCapability) };
    }
    throw new Error(`update non disponible pour: ${resource}`);
  },

  getManyReference: forbidden('getManyReference non disponible.'),
  updateMany: forbidden('updateMany non disponible.'),
  delete: forbidden('Suppression physique interdite (ADR 0010) : décommissionner via le statut.'),
  deleteMany: forbidden('Suppression physique interdite (ADR 0010).'),
} as unknown as DataProvider;
