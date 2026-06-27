import { BooleanField, Datagrid, List, NumberField, TextField } from 'react-admin';

// Vue en lecture seule : couverture des capacités par les applications, et écarts.
export const CoverageList = () => (
  <List title="Couverture des capacités">
    <Datagrid bulkActionButtons={false} rowClick={false}>
      <TextField source="number" label="Numéro" />
      <TextField source="name" label="Capacité" />
      <NumberField source="applicationCount" label="Applications" />
      <BooleanField source="gap" label="Écart (aucune application)" />
    </Datagrid>
  </List>
);
