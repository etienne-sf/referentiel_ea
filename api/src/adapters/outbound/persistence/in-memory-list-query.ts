import type { FilterCondition, ListQuery, Page } from '../../../domain/ports/list-query.js';

/** Applique tri / filtres / pagination en mémoire (adaptateurs de test). */
export function applyListQuery<T>(
  items: readonly T[],
  query: ListQuery,
  readField: (item: T, field: string) => unknown,
): Page<T> {
  let rows = items.filter((item) =>
    query.filters.every((filter) => matches(readField(item, filter.field), filter)),
  );

  for (const sort of [...query.sort].reverse()) {
    const direction = sort.order === 'DESC' ? -1 : 1;
    rows = [...rows].sort(
      (a, b) => compare(readField(a, sort.field), readField(b, sort.field)) * direction,
    );
  }

  const total = rows.length;
  const start = (query.pagination.page - 1) * query.pagination.perPage;
  return { items: rows.slice(start, start + query.pagination.perPage), total };
}

function text(value: unknown): string {
  return value == null ? '' : String(value).toLowerCase();
}

function matches(raw: unknown, filter: FilterCondition): boolean {
  const haystack = text(raw);
  const needle = text(filter.value);
  switch (filter.operator) {
    case 'CONTAINS':
      return haystack.includes(needle);
    case 'EQUALS':
      return haystack === needle;
    case 'STARTS_WITH':
      return haystack.startsWith(needle);
    case 'ENDS_WITH':
      return haystack.endsWith(needle);
    case 'IS_EMPTY':
      return raw == null || raw === '';
    case 'IS_NOT_EMPTY':
      return raw != null && raw !== '';
  }
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return text(a).localeCompare(text(b));
}
