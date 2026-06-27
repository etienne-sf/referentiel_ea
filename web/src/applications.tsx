import {
  AutocompleteInput,
  Create,
  CreateButton,
  Edit,
  SimpleForm,
  SaveButton,
  TextInput,
  Title,
  Toolbar,
  required,
  useRecordContext,
} from 'react-admin';
import { CRITICITES, NOMBRES_UTILISATEURS, STATUTS, choix } from './choices';
import { DataList, type Column } from './DataList';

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

// Formulaire partagé création/modification (anomalie #4).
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

// Colonnes de la liste (socle technique) : tri/filtre/pagination côté base,
// cellules éditables en ligne (validation serveur via update).
const APPLICATION_COLUMNS: Column[] = [
  { field: 'number', headerName: 'Numéro', type: 'link', width: 130 },
  { field: 'nom', headerName: 'Nom', editable: true, flex: 1 },
  { field: 'statut', headerName: 'Statut', editable: true, type: 'singleSelect', options: STATUTS },
  { field: 'responsableMetier', headerName: 'Responsable métier', editable: true, flex: 1 },
  {
    field: 'criticiteMetier',
    headerName: 'Criticité',
    editable: true,
    type: 'singleSelect',
    options: CRITICITES,
  },
  { field: 'techno', headerName: 'Techno', editable: true, flex: 1 },
  {
    field: 'nombreUtilisateurs',
    headerName: 'Utilisateurs',
    editable: true,
    type: 'singleSelect',
    options: NOMBRES_UTILISATEURS,
  },
  { field: 'urlProd', headerName: 'URL de prod', editable: true, flex: 1 },
  { field: 'chefDeProjet', headerName: 'Chef de projet', editable: true, flex: 1 },
];

export const ApplicationList = () => (
  <>
    <Title title="Applications" />
    <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '8px 0' }}>
      <CreateButton />
    </div>
    <DataList resource="applications" columns={APPLICATION_COLUMNS} />
  </>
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
