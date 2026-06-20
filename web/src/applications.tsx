import {
  Create,
  Datagrid,
  Edit,
  List,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  required,
  useRecordContext,
} from 'react-admin';
import { CRITICITES, NOMBRES_UTILISATEURS, STATUTS, choix } from './choices';

// Titre au singulier « Application {nom} » (anomalie #1).
const TitreApplication = () => {
  const record = useRecordContext<{ nom?: string }>();
  return <span>Application {record?.nom ?? ''}</span>;
};

// Formulaire partagé entre création et modification (même rendu — anomalie #4).
const ApplicationForm = () => (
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
);

export const ApplicationList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="nom" />
      <TextField source="statut" />
      <TextField source="responsableMetier" label="Responsable métier" />
      <TextField source="criticiteMetier" label="Criticité" />
      <TextField source="nombreUtilisateurs" label="Utilisateurs" />
    </Datagrid>
  </List>
);

export const ApplicationCreate = () => (
  <Create title="Nouvelle application" redirect="list">
    <ApplicationForm />
  </Create>
);

export const ApplicationEdit = () => (
  <Edit title={<TitreApplication />} redirect="list">
    <ApplicationForm />
  </Edit>
);
