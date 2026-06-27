// Contrat de liste générique (ADR 0013 / socle technique) : tri, filtres et
// pagination exécutés côté base, réutilisable par toutes les entités.

export type SortOrder = 'ASC' | 'DESC';

export interface SortItem {
  readonly field: string;
  readonly order: SortOrder;
}

export type FilterOperator =
  | 'CONTAINS'
  | 'EQUALS'
  | 'STARTS_WITH'
  | 'ENDS_WITH'
  | 'IS_EMPTY'
  | 'IS_NOT_EMPTY';

export interface FilterCondition {
  readonly field: string;
  readonly operator: FilterOperator;
  readonly value?: string;
}

export interface ListQuery {
  readonly pagination: { readonly page: number; readonly perPage: number };
  readonly sort: readonly SortItem[];
  readonly filters: readonly FilterCondition[];
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly total: number;
}
