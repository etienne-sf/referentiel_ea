import { Title } from 'react-admin';
import { DataList, type Column } from './DataList';

// Vue en lecture seule : couverture des capacités par les applications, et écarts.
// Tri / critères / pagination côté base (coveragePage), comme toute liste (ADR 0013).
const COVERAGE_COLUMNS: Column[] = [
  {
    field: 'number',
    headerName: 'Numéro',
    type: 'link',
    linkResource: 'capabilities',
    width: 140,
  },
  { field: 'name', headerName: 'Capacité', flex: 2 },
  { field: 'applicationCount', headerName: 'Applications', width: 140, filterable: false },
  {
    field: 'gap',
    headerName: 'Écart (aucune application)',
    type: 'singleSelect',
    options: ['Oui', 'Non'],
    flex: 1,
  },
];

export const CoverageList = () => (
  <>
    <Title title="Couverture des capacités" />
    <DataList resource="coverage" columns={COVERAGE_COLUMNS} />
  </>
);
