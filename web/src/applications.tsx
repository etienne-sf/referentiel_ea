import {
  AutocompleteInput,
  Create,
  Datagrid,
  Edit,
  List,
  SaveButton,
  SimpleForm,
  TextField,
  TextInput,
  Toolbar,
  required,
  useRecordContext,
} from 'react-admin';
import { CRITICITES, NOMBRES_UTILISATEURS, STATUTS, choix } from './choices';

// Titre au singulier « Application {nom} » (anomalie #1).
const TitreApplication = () => {
  const record = useRecordContext<{ nom?: string }>();
  return <span>Application {record?.nom ?? ''}</span>;
};

// Barre d'outils sans bouton « Supprimer » : la suppression physique est
// interdite (ADR 0010) ; on décommissionne via le statut.
const BarreFormulaire = () => (
  <Toolbar>
    <SaveButton />
  </Toolbar>
);

// Formulaire partagé création/modification (anomalie #4). Les listes fermées
// utilisent AutocompleteInput + autoSelect : la valeur surlignée est validée
// au blur (Tab) — corrige le bug clavier du SelectInput.
const ApplicationForm = () => (
  <SimpleForm toolbar={<BarreFormulaire />}>
    <TextInput source="nom" validate={required()} />
    <TextInput source="descriptionCourte" label="Description courte" multiline />
    <AutocompleteInput
      source="statut"
      choices={choix(STATUTS)}
      validate={required()}
      defaultValue="En service"
      autoSelect
    />
    <AutocompleteInput
      source="criticiteMetier"
      label="Criticité métier"
      choices={choix(CRITICITES)}
      autoSelect
    />
    <TextInput source="techno" />
    <AutocompleteInput
      source="nombreUtilisateurs"
      label="Nombre d'utilisateurs"
      choices={choix(NOMBRES_UTILISATEURS)}
      autoSelect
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
