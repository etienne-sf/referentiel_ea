import type { FilterCondition, SortItem } from '../../../domain/ports/list-query.js';

// Traduction générique du contrat de liste (ADR 0013) en `where` / `orderBy`
// Prisma. Seuls les champs de `allowed` sont acceptés (anti-injection de champ
// arbitraire) ; les autres sont ignorés. Chaque repository caste le résultat
// vers les types Prisma de son modèle.

type Where = Record<string, unknown>;

function conditionFor(filter: FilterCondition, allowed: ReadonlySet<string>): Where | undefined {
  if (!allowed.has(filter.field)) return undefined;
  const field = filter.field;
  const value = filter.value ?? '';
  switch (filter.operator) {
    case 'CONTAINS':
      return { [field]: { contains: value, mode: 'insensitive' } };
    case 'EQUALS':
      return { [field]: { equals: value, mode: 'insensitive' } };
    case 'STARTS_WITH':
      return { [field]: { startsWith: value, mode: 'insensitive' } };
    case 'ENDS_WITH':
      return { [field]: { endsWith: value, mode: 'insensitive' } };
    case 'IS_EMPTY':
      return { [field]: null };
    case 'IS_NOT_EMPTY':
      return { NOT: { [field]: null } };
  }
}

export function whereFrom(
  filters: readonly FilterCondition[],
  allowed: ReadonlySet<string>,
): Where {
  const conditions = filters
    .map((filter) => conditionFor(filter, allowed))
    .filter((condition): condition is Where => condition !== undefined);
  return conditions.length > 0 ? { AND: conditions } : {};
}

export function orderByFrom(
  sort: readonly SortItem[],
  allowed: ReadonlySet<string>,
): Record<string, 'asc' | 'desc'>[] {
  return sort
    .filter((item) => allowed.has(item.field))
    .map((item) => ({ [item.field]: item.order === 'DESC' ? 'desc' : 'asc' }));
}
