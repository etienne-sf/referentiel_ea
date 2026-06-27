import { useCallback, useEffect, useState } from 'react';
import { Box, Button } from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridFilterModel,
  type GridPaginationModel,
  type GridRenderCellParams,
  type GridRowModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import { useDataProvider, useNotify, useRedirect } from 'react-admin';

// API de colonne maison : MUI X est encapsulé derrière ce type (ADR 0013),
// pour rester remplaçable sans toucher les écrans appelants.
export interface Column {
  field: string;
  headerName: string;
  editable?: boolean;
  flex?: number;
  width?: number;
  type?: 'text' | 'singleSelect' | 'link';
  options?: readonly string[];
}

type SortItem = { field: string; order: 'ASC' | 'DESC' };
type FilterCondition = { field: string; operator: string; value?: string };

// Tri/filtre/pagination exécutés côté base (socle technique) : le dataProvider
// est appelé avec ce contrat riche (multi-tri + opérateurs).
interface ServerDataProvider {
  getList: (
    resource: string,
    params: {
      pagination: { page: number; perPage: number };
      sort: SortItem[];
      filter: FilterCondition[];
    },
  ) => Promise<{ data: GridRowModel[]; total: number }>;
  update: (
    resource: string,
    params: { id: unknown; data: GridRowModel; previousData: GridRowModel },
  ) => Promise<{ data: GridRowModel }>;
}

// Opérateurs MUI X → opérateurs du socle (les non gérés sont ignorés en v1).
const OPERATORS: Record<string, string> = {
  contains: 'CONTAINS',
  equals: 'EQUALS',
  startsWith: 'STARTS_WITH',
  endsWith: 'ENDS_WITH',
  isEmpty: 'IS_EMPTY',
  isNotEmpty: 'IS_NOT_EMPTY',
};

export interface DataListProps {
  resource: string;
  columns: Column[];
}

export const DataList = ({ resource, columns }: DataListProps) => {
  const provider = useDataProvider() as unknown as ServerDataProvider;
  const notify = useNotify();
  const redirect = useRedirect();
  const [rows, setRows] = useState<GridRowModel[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 25,
  });
  const [sortModel, setSortModel] = useState<GridSortModel>([]);
  const [filterModel, setFilterModel] = useState<GridFilterModel>({ items: [] });

  useEffect(() => {
    let active = true;
    setLoading(true);
    const sort: SortItem[] = sortModel.map((item) => ({
      field: item.field,
      order: item.sort === 'desc' ? 'DESC' : 'ASC',
    }));
    const filter: FilterCondition[] = filterModel.items
      .filter((item) => OPERATORS[item.operator] !== undefined)
      .map((item) => ({
        field: item.field,
        operator: OPERATORS[item.operator] as string,
        ...(item.value != null && item.value !== '' && { value: String(item.value) }),
      }));
    provider
      .getList(resource, {
        pagination: { page: paginationModel.page + 1, perPage: paginationModel.pageSize },
        sort,
        filter,
      })
      .then((result) => {
        if (!active) return;
        setRows(result.data);
        setRowCount(result.total);
      })
      .catch((error: Error) => notify(error.message || 'Erreur de chargement', { type: 'error' }))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [provider, resource, paginationModel, sortModel, filterModel, notify]);

  const processRowUpdate = useCallback(
    async (newRow: GridRowModel, oldRow: GridRowModel) => {
      const result = await provider.update(resource, {
        id: newRow['id'],
        data: newRow,
        previousData: oldRow,
      });
      return result.data;
    },
    [provider, resource],
  );

  // Une colonne de type « link » est en lecture seule et ouvre la fiche.
  const gridColumns: GridColDef[] = columns.map((column) => {
    const base: GridColDef = {
      field: column.field,
      headerName: column.headerName,
      editable: column.type === 'link' ? false : (column.editable ?? false),
      ...(column.flex !== undefined && { flex: column.flex }),
      ...(column.width !== undefined && { width: column.width }),
    };
    if (column.type === 'singleSelect') {
      return {
        ...base,
        type: 'singleSelect',
        valueOptions: column.options ? [...column.options] : [],
      };
    }
    if (column.type === 'link') {
      return {
        ...base,
        renderCell: (params: GridRenderCellParams) => (
          <Button size="small" variant="text" onClick={() => redirect('edit', resource, params.id)}>
            {String(params.value ?? '')}
          </Button>
        ),
      };
    }
    return base;
  });

  return (
    <Box sx={{ height: 'calc(100vh - 180px)', width: '100%' }}>
      <DataGrid
        rows={rows}
        columns={gridColumns}
        rowCount={rowCount}
        loading={loading}
        paginationMode="server"
        sortingMode="server"
        filterMode="server"
        pageSizeOptions={[10, 25, 50, 100]}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        sortModel={sortModel}
        onSortModelChange={setSortModel}
        filterModel={filterModel}
        onFilterModelChange={setFilterModel}
        processRowUpdate={processRowUpdate}
        onProcessRowUpdateError={(error: Error) =>
          notify(error.message || 'Échec de la mise à jour', { type: 'error' })
        }
      />
    </Box>
  );
};
