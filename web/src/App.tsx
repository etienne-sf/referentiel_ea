import { Admin, Layout, Menu, Resource, useSidebarState, type LayoutProps } from 'react-admin';
import { ApplicationCreate, ApplicationEdit, ApplicationList } from './applications';
import { dataProvider } from './dataProvider';

// Densité réduite : champs compacts pleine largeur (anomalie #5) ; menu replié
// à 0 quand il est fermé.
const themeCompact = {
  sidebar: { closedWidth: 0 },
  components: {
    MuiTextField: { defaultProps: { size: 'small' as const, fullWidth: true } },
    MuiFormControl: { defaultProps: { size: 'small' as const, fullWidth: true } },
    MuiInputBase: { defaultProps: { size: 'small' as const } },
  },
};

// Le menu se referme après navigation (anomalie #2/#3 partiel).
const MonMenu = () => {
  const [, setOpen] = useSidebarState();
  return (
    <Menu>
      <Menu.Item to="/applications" primaryText="Applications" onClick={() => setOpen(false)} />
    </Menu>
  );
};

const MonLayout = (props: LayoutProps) => <Layout {...props} menu={MonMenu} />;

export const App = () => (
  <Admin
    dataProvider={dataProvider}
    layout={MonLayout}
    theme={themeCompact}
    title="Référentiel EA — Catalogue des applications"
  >
    <Resource
      name="applications"
      options={{ label: 'Applications' }}
      recordRepresentation="nom"
      list={ApplicationList}
      edit={ApplicationEdit}
      create={ApplicationCreate}
    />
  </Admin>
);
