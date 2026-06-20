import { Admin, Resource } from 'react-admin';
import { ApplicationCreate, ApplicationList, ApplicationShow } from './applications';
import { dataProvider } from './dataProvider';

export const App = () => (
  <Admin dataProvider={dataProvider} title="Référentiel EA — Catalogue des applications">
    <Resource
      name="applications"
      options={{ label: 'Applications' }}
      list={ApplicationList}
      show={ApplicationShow}
      create={ApplicationCreate}
    />
  </Admin>
);
