import { Admin, Layout, Menu, Resource, useSidebarState, type LayoutProps } from 'react-admin';
import { ApplicationCreate, ApplicationEdit, ApplicationList } from './applications';
import { CapabilityCreate, CapabilityEdit, CapabilityList } from './capabilities';
import { CoverageList } from './coverage';
import { dataProvider } from './dataProvider';

// Densité réduite (anomalie #5) ; menu replié à 0 quand fermé.
const themeCompact = {
  sidebar: { closedWidth: 0 },
  components: {
    MuiTextField: { defaultProps: { size: 'small' as const, fullWidth: true } },
    MuiFormControl: { defaultProps: { size: 'small' as const, fullWidth: true } },
    MuiInputBase: { defaultProps: { size: 'small' as const } },
  },
};

const MonMenu = () => {
  const [, setOpen] = useSidebarState();
  const close = () => setOpen(false);
  return (
    <Menu>
      <Menu.Item to="/applications" primaryText="Applications" onClick={close} />
      <Menu.Item to="/capabilities" primaryText="Capacités" onClick={close} />
      <Menu.Item to="/coverage" primaryText="Couverture" onClick={close} />
    </Menu>
  );
};

const MonLayout = (props: LayoutProps) => <Layout {...props} menu={MonMenu} />;

export const App = () => (
  <Admin dataProvider={dataProvider} layout={MonLayout} theme={themeCompact} title="Référentiel EA">
    <Resource
      name="applications"
      options={{ label: 'Applications' }}
      recordRepresentation="nom"
      list={ApplicationList}
      edit={ApplicationEdit}
      create={ApplicationCreate}
    />
    <Resource
      name="capabilities"
      options={{ label: 'Capacités' }}
      recordRepresentation="name"
      list={CapabilityList}
      edit={CapabilityEdit}
      create={CapabilityCreate}
    />
    <Resource name="coverage" options={{ label: 'Couverture' }} list={CoverageList} />
  </Admin>
);
