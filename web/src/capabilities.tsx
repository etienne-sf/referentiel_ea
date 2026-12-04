import {
  AutocompleteInput,
  Create,
  CreateButton,
  Edit,
  ReferenceInput,
  SimpleForm,
  TextInput,
  Title,
  required,
  useRecordContext,
} from 'react-admin';
import { DataList, type Column } from './DataList';
import { FormToolbar } from './FormToolbar';

const CapabilityTitle = () => {
  const record = useRecordContext<{ name?: string }>();
  return <span>Capacité {record?.name ?? ''}</span>;
};

// Formulaire partagé création/édition.
const CapabilityForm = () => (
  <SimpleForm toolbar={<FormToolbar />}>
    <TextInput
      source="name"
      label="Nom"
      validate={required()}
      helperText="Nommez la capacité par un nom (objet métier + activité nominalisée), pas un verbe. Ex. : « Gestion de la relation client », « Facturation ». Les verbes sont réservés aux processus."
    />
    <TextInput source="description" multiline />
    <ReferenceInput source="parentId" reference="capabilities">
      <AutocompleteInput
        label="Capacité parente"
        optionText="name"
        fullWidth
        sx={{ minWidth: 420 }}
      />
    </ReferenceInput>
  </SimpleForm>
);

// Le parent se change dans la fiche (déplacement dans l'arbre : renumérotation
// du sous-arbre) ; en liste, il est affiché en lecture seule.
const CAPABILITY_COLUMNS: Column[] = [
  { field: 'number', headerName: 'Numéro', type: 'link', width: 140 },
  { field: 'name', headerName: 'Nom', editable: true, flex: 1 },
  { field: 'description', headerName: 'Description', editable: true, flex: 2 },
  {
    field: 'parentName',
    headerName: 'Parent',
    flex: 1,
    sortable: false,
    filterable: false,
  },
];

export const CapabilityList = () => (
  <>
    <Title title="Capacités" />
    <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '8px 0' }}>
      <CreateButton />
    </div>
    <DataList resource="capabilities" columns={CAPABILITY_COLUMNS} />
  </>
);

export const CapabilityCreate = () => (
  <Create title="Nouvelle capacité" redirect="list" mutationMode="pessimistic">
    <CapabilityForm />
  </Create>
);

export const CapabilityEdit = () => (
  <Edit title={<CapabilityTitle />} redirect="list" mutationMode="pessimistic">
    <CapabilityForm />
  </Edit>
);
