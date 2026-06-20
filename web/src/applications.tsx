import {
  Create,
  Datagrid,
  List,
  SelectInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  UrlField,
  required,
} from 'react-admin';
import { CRITICITES, NOMBRES_UTILISATEURS, STATUTS, choix } from './choices';

export const ApplicationList = () => (
  <List>
    <Datagrid rowClick="show">
      <TextField source="nom" />
      <TextField source="statut" />
      <TextField source="responsableMetier" label="Responsable métier" />
      <TextField source="criticiteMetier" label="Criticité" />
      <TextField source="nombreUtilisateurs" label="Utilisateurs" />
    </Datagrid>
  </List>
);

export const ApplicationShow = () => (
  <Show>
    <SimpleShowLayout>
      <TextField source="nom" />
      <TextField source="descriptionCourte" label="Description courte" />
      <TextField source="statut" />
      <TextField source="criticiteMetier" label="Criticité métier" />
      <TextField source="techno" />
      <TextField source="nombreUtilisateurs" label="Nombre d'utilisateurs" />
      <UrlField source="urlProd" label="URL de prod" />
      <TextField source="responsableMetier" label="Responsable métier" />
      <TextField source="chefDeProjet" label="Chef de projet" />
    </SimpleShowLayout>
  </Show>
);

export const ApplicationCreate = () => (
  <Create redirect="list">
    <SimpleForm>
      <TextInput source="nom" validate={required()} />
      <TextInput source="descriptionCourte" label="Description courte" multiline />
      <SelectInput
        source="statut"
        choices={choix(STATUTS)}
        validate={required()}
        defaultValue="En service"
      />
      <SelectInput source="criticiteMetier" label="Criticité métier" choices={choix(CRITICITES)} />
      <TextInput source="techno" />
      <SelectInput
        source="nombreUtilisateurs"
        label="Nombre d'utilisateurs"
        choices={choix(NOMBRES_UTILISATEURS)}
      />
      <TextInput source="urlProd" label="URL de prod" />
      <TextInput source="responsableMetier" label="Responsable métier" validate={required()} />
      <TextInput source="chefDeProjet" label="Chef de projet" />
    </SimpleForm>
  </Create>
);
