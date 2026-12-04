import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Popover,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  DataGrid,
  Toolbar,
  type GridColDef,
  type GridColumnVisibilityModel,
  type GridPaginationModel,
  type GridRenderCellParams,
  type GridRowModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import { frFR } from '@mui/x-data-grid/locales';
import { useDataProvider, useNotify, useRedirect } from 'react-admin';

// Composant de liste UNIQUE du socle (ADR 0013) : toute liste de l'application
// passe par lui (garde-fou ESLint). MUI X (Community) est encapsulé derrière
// cette API de colonne, pour rester remplaçable sans toucher les écrans.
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
  /** Colonne « link » : ressource dont la fiche est ouverte (défaut : la ressource de la liste). */
  linkResource?: string;
}

type SortItem = { field: string; order: 'ASC' | 'DESC' };

// Opérateurs du socle (contrat de liste côté base).
type Operator = 'CONTAINS' | 'EQUALS' | 'STARTS_WITH' | 'ENDS_WITH' | 'IS_EMPTY' | 'IS_NOT_EMPTY';

/** Critère de filtre actif. Donnée simple et sérialisable (future sauvegarde des préférences). */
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

// --- Préférences d'affichage des colonnes : par navigateur (best effort). ---
// L'enregistrement côté serveur, par utilisateur, est au backlog.

interface ColumnPrefs {
  /** Ordre choisi (null = ordre par défaut de l'écran). */
  order: string[] | null;
  /** Colonnes masquées. */
  hidden: string[];
}
const DEFAULT_PREFS: ColumnPrefs = { order: null, hidden: [] };
const prefsKey = (resource: string) => `referentiel-ea:liste:${resource}:colonnes`;

function readPrefs(resource: string): ColumnPrefs {
  try {
    const raw = window.localStorage.getItem(prefsKey(resource));
    const parsed = raw ? (JSON.parse(raw) as Partial<ColumnPrefs>) : null;
    return {
      order: Array.isArray(parsed?.order) ? parsed.order.map(String) : null,
      hidden: Array.isArray(parsed?.hidden) ? parsed.hidden.map(String) : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(resource: string, prefs: ColumnPrefs) {
  try {
    if (prefs.order === null && prefs.hidden.length === 0) {
      window.localStorage.removeItem(prefsKey(resource));
    } else {
      window.localStorage.setItem(prefsKey(resource), JSON.stringify(prefs));
    }
  } catch {
    // stockage indisponible (navigation privée…) : préférences non conservées
  }
}

/** Ordre effectif : l'ordre mémorisé, purgé des colonnes disparues, complété des nouvelles. */
function effectiveOrder(columns: Column[], saved: string[] | null): string[] {
  const fields = columns.map((c) => c.field);
  if (!saved) return fields;
  const known = saved.filter((f) => fields.includes(f));
  return [...known, ...fields.filter((f) => !known.includes(f))];
}

// --- État partagé avec les slots de la grille (barre d'outils, panneau Colonnes). ---

interface ListState {
  columns: Column[];
  headerOf: (field: string) => string;
  criteria: Criterion[];
  setCriteria: (next: Criterion[]) => void;
  /** Colonnes affichées, dans l'ordre d'affichage. */
  shown: string[];
  /** Applique un nouveau choix de colonnes affichées (ordre compris). */
  applyShown: (shown: string[]) => void;
}
const ListContext = createContext<ListState | null>(null);

function useListState(): ListState {
  const state = useContext(ListContext);
  if (!state) throw new Error('ListContext absent : composant hors DataList.');
  return state;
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
  const [criteria, setCriteriaState] = useState<Criterion[]>([]);
  const [prefs, setPrefsState] = useState<ColumnPrefs>(() => readPrefs(resource));

  const setPrefs = useCallback(
    (next: ColumnPrefs) => {
      setPrefsState(next);
      writePrefs(resource, next);
    },
    [resource],
  );

  const order = useMemo(() => effectiveOrder(columns, prefs.order), [columns, prefs.order]);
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

  const listState: ListState = {
    columns,
    headerOf,
    criteria,
    setCriteria: (next) => {
      setCriteriaState(next);
      setPaginationModel((p) => ({ ...p, page: 0 }));
    },
    shown: order.filter((field) => !prefs.hidden.includes(field)),
    applyShown: (shown) => {
      const rest = order.filter((field) => !shown.includes(field));
      const isDefault = rest.length === 0 && shown.every((field, i) => field === columns[i]?.field);
      setPrefs(isDefault ? DEFAULT_PREFS : { order: [...shown, ...rest], hidden: rest });
    },
  };

  const visibilityModel: GridColumnVisibilityModel = Object.fromEntries(
    prefs.hidden.map((field) => [field, false]),
  );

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
              onClick={() => redirect('edit', column.linkResource ?? resource, params.id)}
            >
              {String(params.value ?? '')}
            </Button>
          ),
        };
      }
      return base;
    });

  return (
    <ListContext.Provider value={listState}>
      <Box sx={{ height: 'calc(100vh - 180px)', width: '100%' }}>
        <DataGrid
          rows={rows}
          columns={gridColumns}
          rowCount={rowCount}
          loading={loading}
          paginationMode="server"
          sortingMode="server"
          // Filtres : critères gérés par ce composant (plusieurs critères en ET),
          // le filtre MUI X Community étant limité à un seul critère (ADR 0013).
          disableColumnFilter
          showToolbar
          localeText={frFR.components.MuiDataGrid.defaultProps.localeText}
          slots={{ toolbar: ListToolbar }}
          // Le choix des colonnes passe par le seul bouton « Colonnes » de la barre
          // d'outils : « Masquer » / « Gérer les colonnes » retirés du menu d'en-tête.
          slotProps={{ columnMenu: { slots: { columnMenuColumnsItem: null } } }}
          columnVisibilityModel={visibilityModel}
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
    </ListContext.Provider>
  );
};

function criterionLabel(criterion: Criterion, headerOf: (field: string) => string): string {
  const base = `${headerOf(criterion.field)} ${OPERATOR_LABELS[criterion.operator]}`;
  return needsValue(criterion.operator) ? `${base} « ${criterion.value ?? ''} »` : base;
}

/** Barre d'outils de la grille : critères actifs, ajout d'un critère, panneau Colonnes. */
const ListToolbar = () => {
  const { criteria, setCriteria, headerOf, columns } = useListState();
  return (
    <Toolbar>
      <Box
        sx={{ flex: 1, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', py: 0.5 }}
      >
        {criteria.map((criterion, index) => {
          const label = criterionLabel(criterion, headerOf);
          return (
            <Chip
              key={`${criterion.field}-${criterion.operator}-${criterion.value ?? ''}-${index}`}
              label={label}
              size="small"
              onDelete={() => setCriteria(criteria.filter((_, i) => i !== index))}
              deleteIcon={
                <span role="button" aria-label={`Retirer le critère ${label}`}>
                  ✕
                </span>
              }
            />
          );
        })}
        {criteria.length > 1 && (
          <Button size="small" onClick={() => setCriteria([])}>
            Tout effacer
          </Button>
        )}
      </Box>
      <CriterionEditor
        columns={columns.filter((c) => c.filterable ?? true)}
        onAdd={(criterion) => setCriteria([...criteria, criterion])}
      />
      <ColumnsDialog />
    </Toolbar>
  );
};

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
      <Button size="small" onClick={(e) => setAnchor(e.currentTarget)}>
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

/**
 * Déplace d'un cran les éléments sélectionnés (vers le haut si delta = -1),
 * en bloc : un élément ne passe pas par-dessus un autre élément sélectionné.
 */
export function moveSelected(list: string[], selected: string[], delta: -1 | 1): string[] {
  const next = [...list];
  const indexes = next.map((_, i) => i).filter((i) => selected.includes(next[i] as string));
  if (delta === 1) indexes.reverse();
  for (const i of indexes) {
    const j = i + delta;
    if (j < 0 || j >= next.length || selected.includes(next[j] as string)) continue;
    [next[i], next[j]] = [next[j] as string, next[i] as string];
  }
  return next;
}

/** Liste à sélection multiple (clic = sélectionner / désélectionner). */
const FieldList = ({
  label,
  fields,
  selected,
  onToggle,
  onDoubleClick,
}: {
  label: string;
  fields: string[];
  selected: string[];
  onToggle: (field: string) => void;
  onDoubleClick: (field: string) => void;
}) => {
  const { headerOf } = useListState();
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Paper variant="outlined" sx={{ height: 320, overflow: 'auto' }}>
        <List dense aria-label={label} aria-multiselectable="true" role="listbox">
          {fields.map((field) => (
            <ListItemButton
              key={field}
              role="option"
              aria-selected={selected.includes(field)}
              selected={selected.includes(field)}
              onClick={() => onToggle(field)}
              onDoubleClick={() => onDoubleClick(field)}
            >
              <ListItemText primary={headerOf(field)} />
            </ListItemButton>
          ))}
        </List>
      </Paper>
    </Box>
  );
};

/**
 * Fenêtre « Colonnes » : champs disponibles à gauche, champs affichés (dans
 * l'ordre) à droite. Flèches → / ← pour ajouter / retirer, ↑ / ↓ pour déplacer
 * la sélection (plusieurs champs à la fois). Adaptée aux objets à nombreux champs.
 * Le glisser-déposer des en-têtes est une fonction MUI X Pro (non retenue, ADR 0013).
 */
const ColumnsDialog = () => {
  const { columns, shown, applyShown } = useListState();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(shown);
  const [pickedAvailable, setPickedAvailable] = useState<string[]>([]);
  const [pickedShown, setPickedShown] = useState<string[]>([]);

  // Disponibles : dans l'ordre par défaut de l'écran.
  const available = columns.map((c) => c.field).filter((field) => !draft.includes(field));
  const toggleIn = (list: string[], field: string) =>
    list.includes(field) ? list.filter((f) => f !== field) : [...list, field];

  const openDialog = () => {
    setDraft(shown);
    setPickedAvailable([]);
    setPickedShown([]);
    setOpen(true);
  };
  const add = (fields: string[]) => {
    // ajout en fin de liste, dans l'ordre par défaut
    setDraft([...draft, ...available.filter((f) => fields.includes(f))]);
    setPickedAvailable([]);
  };
  const remove = (fields: string[]) => {
    setDraft(draft.filter((f) => !fields.includes(f)));
    setPickedShown([]);
  };
  const shownPicked = draft.filter((f) => pickedShown.includes(f));
  const canUp = shownPicked.length > 0 && !shownPicked.every((f, i) => draft[i] === f);
  const canDown =
    shownPicked.length > 0 &&
    !shownPicked.every((f, i) => draft[draft.length - shownPicked.length + i] === f);

  return (
    <>
      <Button size="small" onClick={openDialog}>
        Colonnes
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Colonnes</DialogTitle>
        <DialogContent>
          <Stack direction="row" spacing={1} alignItems="center">
            <FieldList
              label="Champs disponibles"
              fields={available}
              selected={pickedAvailable}
              onToggle={(f) => setPickedAvailable(toggleIn(pickedAvailable, f))}
              onDoubleClick={(f) => add([f])}
            />
            <Stack spacing={1}>
              <IconButton
                aria-label="Ajouter aux champs affichés"
                title="Ajouter"
                disabled={pickedAvailable.length === 0}
                onClick={() => add(pickedAvailable)}
              >
                →
              </IconButton>
              <IconButton
                aria-label="Retirer des champs affichés"
                title="Retirer"
                // au moins une colonne reste affichée
                disabled={pickedShown.length === 0 || pickedShown.length >= draft.length}
                onClick={() => remove(pickedShown)}
              >
                ←
              </IconButton>
            </Stack>
            <FieldList
              label="Champs affichés"
              fields={draft}
              selected={pickedShown}
              onToggle={(f) => setPickedShown(toggleIn(pickedShown, f))}
              onDoubleClick={(f) => draft.length > 1 && remove([f])}
            />
            <Stack spacing={1}>
              <IconButton
                aria-label="Monter la sélection"
                title="Monter"
                disabled={!canUp}
                onClick={() => setDraft(moveSelected(draft, pickedShown, -1))}
              >
                ↑
              </IconButton>
              <IconButton
                aria-label="Descendre la sélection"
                title="Descendre"
                disabled={!canDown}
                onClick={() => setDraft(moveSelected(draft, pickedShown, 1))}
              >
                ↓
              </IconButton>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(columns.map((c) => c.field))} sx={{ mr: 'auto' }}>
            Par défaut
          </Button>
          <Button onClick={() => setOpen(false)}>Annuler</Button>
          <Button
            variant="contained"
            onClick={() => {
              applyShown(draft);
              setOpen(false);
            }}
          >
            Appliquer
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
