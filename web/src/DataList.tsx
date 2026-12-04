import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Popover,
  Stack,
  TextField,
} from '@mui/material';
import {
  DataGrid,
  type GridColDef,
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
  /** Tri côté base autorisé (défaut : oui). */
  sortable?: boolean;
  /** Proposé comme colonne de critère de filtre (défaut : oui). */
  filterable?: boolean;
  flex?: number;
  width?: number;
  type?: 'text' | 'singleSelect' | 'link';
  options?: readonly string[];
}

type SortItem = { field: string; order: 'ASC' | 'DESC' };

// Opérateurs du socle (contrat de liste côté base).
type Operator = 'CONTAINS' | 'EQUALS' | 'STARTS_WITH' | 'ENDS_WITH' | 'IS_EMPTY' | 'IS_NOT_EMPTY';

/** Critère de filtre actif. Donnée simple et sérialisable (future sauvegarde des filtres). */
export interface Criterion {
  field: string;
  operator: Operator;
  value?: string;
}

const OPERATOR_LABELS: Record<Operator, string> = {
  CONTAINS: 'contient',
  EQUALS: 'est égal à',
  STARTS_WITH: 'commence par',
  ENDS_WITH: 'se termine par',
  IS_EMPTY: 'est vide',
  IS_NOT_EMPTY: 'n’est pas vide',
};
const OPERATORS = Object.keys(OPERATOR_LABELS) as Operator[];
const needsValue = (operator: Operator) => operator !== 'IS_EMPTY' && operator !== 'IS_NOT_EMPTY';

// Tri/filtre/pagination exécutés côté base (socle technique) : le dataProvider
// est appelé avec ce contrat riche (multi-tri + critères combinés en ET).
interface ServerDataProvider {
  getList: (
    resource: string,
    params: {
      pagination: { page: number; perPage: number };
      sort: SortItem[];
      filter: Criterion[];
    },
  ) => Promise<{ data: GridRowModel[]; total: number }>;
  update: (
    resource: string,
    params: { id: unknown; data: GridRowModel; previousData: GridRowModel },
  ) => Promise<{ data: GridRowModel }>;
}

// --- Ordre des colonnes : préférence propre au navigateur (best effort). ---

const orderKey = (resource: string) => `referentiel-ea:liste:${resource}:ordre-colonnes`;

function readOrder(resource: string): string[] | null {
  try {
    const raw = window.localStorage.getItem(orderKey(resource));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.map(String) : null;
  } catch {
    return null;
  }
}

function writeOrder(resource: string, order: string[] | null) {
  try {
    if (order) window.localStorage.setItem(orderKey(resource), JSON.stringify(order));
    else window.localStorage.removeItem(orderKey(resource));
  } catch {
    // stockage indisponible (navigation privée…) : l'ordre ne sera pas conservé
  }
}

/** Ordre effectif : l'ordre mémorisé, purgé des colonnes disparues, complété des nouvelles. */
function effectiveOrder(columns: Column[], saved: string[] | null): string[] {
  const fields = columns.map((c) => c.field);
  if (!saved) return fields;
  const known = saved.filter((f) => fields.includes(f));
  return [...known, ...fields.filter((f) => !known.includes(f))];
}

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
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [savedOrder, setSavedOrder] = useState<string[] | null>(() => readOrder(resource));

  const order = useMemo(() => effectiveOrder(columns, savedOrder), [columns, savedOrder]);
  const headerOf = useCallback(
    (field: string) => columns.find((c) => c.field === field)?.headerName ?? field,
    [columns],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    const sort: SortItem[] = sortModel.map((item) => ({
      field: item.field,
      order: item.sort === 'desc' ? 'DESC' : 'ASC',
    }));
    provider
      .getList(resource, {
        pagination: { page: paginationModel.page + 1, perPage: paginationModel.pageSize },
        sort,
        filter: criteria,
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
  }, [provider, resource, paginationModel, sortModel, criteria, notify]);

  const changeCriteria = (next: Criterion[]) => {
    setCriteria(next);
    setPaginationModel((p) => ({ ...p, page: 0 }));
  };

  const changeOrder = (next: string[] | null) => {
    setSavedOrder(next);
    writeOrder(resource, next);
  };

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
  const gridColumns: GridColDef[] = order
    .map((field) => columns.find((c) => c.field === field))
    .filter((column): column is Column => column !== undefined)
    .map((column) => {
      const base: GridColDef = {
        field: column.field,
        headerName: column.headerName,
        editable: column.type === 'link' ? false : (column.editable ?? false),
        sortable: column.sortable ?? true,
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
            <Button
              size="small"
              variant="text"
              onClick={() => redirect('edit', resource, params.id)}
            >
              {String(params.value ?? '')}
            </Button>
          ),
        };
      }
      return base;
    });

  return (
    <Box sx={{ width: '100%' }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ mb: 1, alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
      >
        <Box sx={{ flex: 1, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          {criteria.map((criterion, index) => {
            const label = criterionLabel(criterion, headerOf);
            return (
              <Chip
                key={`${criterion.field}-${criterion.operator}-${criterion.value ?? ''}-${index}`}
                label={label}
                onDelete={() => changeCriteria(criteria.filter((_, i) => i !== index))}
                deleteIcon={
                  <span role="button" aria-label={`Retirer le critère ${label}`}>
                    ✕
                  </span>
                }
              />
            );
          })}
          {criteria.length > 1 && (
            <Button size="small" onClick={() => changeCriteria([])}>
              Tout effacer
            </Button>
          )}
        </Box>
        <CriterionEditor
          columns={columns.filter((c) => c.filterable ?? true)}
          onAdd={(criterion) => changeCriteria([...criteria, criterion])}
        />
        <ColumnOrderEditor
          order={order}
          headerOf={headerOf}
          customized={savedOrder !== null}
          onChange={changeOrder}
        />
      </Stack>
      <Box sx={{ height: 'calc(100vh - 230px)', width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={gridColumns}
          rowCount={rowCount}
          loading={loading}
          paginationMode="server"
          sortingMode="server"
          // Filtres : critères gérés par ce composant (plusieurs critères en ET),
          // le filtre MUI X Community étant limité à un seul critère.
          disableColumnFilter
          pageSizeOptions={[10, 25, 50, 100]}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          sortModel={sortModel}
          onSortModelChange={setSortModel}
          processRowUpdate={processRowUpdate}
          onProcessRowUpdateError={(error: Error) =>
            notify(error.message || 'Échec de la mise à jour', { type: 'error' })
          }
        />
      </Box>
    </Box>
  );
};

function criterionLabel(criterion: Criterion, headerOf: (field: string) => string): string {
  const base = `${headerOf(criterion.field)} ${OPERATOR_LABELS[criterion.operator]}`;
  return needsValue(criterion.operator) ? `${base} « ${criterion.value ?? ''} »` : base;
}

/** Ajout d'un critère : colonne + opérateur + valeur. */
const CriterionEditor = ({
  columns,
  onAdd,
}: {
  columns: Column[];
  onAdd: (criterion: Criterion) => void;
}) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [field, setField] = useState(columns[0]?.field ?? '');
  const [operator, setOperator] = useState<Operator>('CONTAINS');
  const [value, setValue] = useState('');
  const column = columns.find((c) => c.field === field);
  const complete = field !== '' && (!needsValue(operator) || value.trim() !== '');

  const add = () => {
    if (!complete) return;
    onAdd({ field, operator, ...(needsValue(operator) && { value: value.trim() }) });
    setValue('');
    setAnchor(null);
  };

  return (
    <>
      <Button size="small" variant="outlined" onClick={(e) => setAnchor(e.currentTarget)}>
        Filtrer
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Stack
          component="form"
          spacing={2}
          sx={{ p: 2, width: 320 }}
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <TextField
            select
            label="Colonne"
            size="small"
            value={field}
            onChange={(e) => {
              setField(e.target.value);
              setValue('');
            }}
          >
            {columns.map((c) => (
              <MenuItem key={c.field} value={c.field}>
                {c.headerName}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Opérateur"
            size="small"
            value={operator}
            onChange={(e) => setOperator(e.target.value as Operator)}
          >
            {OPERATORS.map((op) => (
              <MenuItem key={op} value={op}>
                {OPERATOR_LABELS[op]}
              </MenuItem>
            ))}
          </TextField>
          {needsValue(operator) &&
            (column?.type === 'singleSelect' && operator === 'EQUALS' ? (
              <TextField
                select
                label="Valeur"
                size="small"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              >
                {(column.options ?? []).map((option) => (
                  <MenuItem key={option} value={option}>
                    {option}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <TextField
                label="Valeur"
                size="small"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
              />
            ))}
          <Button type="submit" variant="contained" disabled={!complete}>
            Ajouter le critère
          </Button>
        </Stack>
      </Popover>
    </>
  );
};

/** Ordre des colonnes : monter / descendre (glisser-déposer = MUI X Pro). */
const ColumnOrderEditor = ({
  order,
  headerOf,
  customized,
  onChange,
}: {
  order: string[];
  headerOf: (field: string) => string;
  customized: boolean;
  onChange: (order: string[] | null) => void;
}) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target] as string, next[index] as string];
    onChange(next);
  };

  return (
    <>
      <Button size="small" variant="outlined" onClick={(e) => setAnchor(e.currentTarget)}>
        Colonnes
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <List dense sx={{ width: 300 }}>
          {order.map((field, index) => {
            const header = headerOf(field);
            return (
              <ListItem
                key={field}
                secondaryAction={
                  <>
                    <IconButton
                      size="small"
                      aria-label={`Monter ${header}`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`Descendre ${header}`}
                      disabled={index === order.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </IconButton>
                  </>
                }
              >
                <ListItemText primary={header} />
              </ListItem>
            );
          })}
        </List>
        <Box sx={{ px: 2, pb: 2 }}>
          <Button size="small" disabled={!customized} onClick={() => onChange(null)}>
            Ordre par défaut
          </Button>
        </Box>
      </Popover>
    </>
  );
};
