import {
  AutocompleteInput,
  Create,
  Datagrid,
  Edit,
  List,
  ReferenceField,
  ReferenceInput,
  SaveButton,
  SimpleForm,
  TextField,
  TextInput,
  Toolbar,
  required,
  useRecordContext,
} from 'react-admin';

// Barre Save-only : pas de suppression (ADR 0010 / 0011).
const FormToolbar = () => (
  <Toolbar>
    <SaveButton />
  </Toolbar>
);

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

export const CapabilityList = () => (
  <List>
    <Datagrid rowClick="edit">
      <TextField source="number" label="Numéro" />
      <TextField source="name" label="Nom" />
      <ReferenceField source="parentId" reference="capabilities" label="Parent" link={false}>
        <TextField source="name" />
      </ReferenceField>
    </Datagrid>
  </List>
);

export const CapabilityCreate = () => (
  <Create title="Nouvelle capacité" redirect="list">
    <CapabilityForm />
  </Create>
);

export const CapabilityEdit = () => (
  <Edit title={<CapabilityTitle />} redirect="list">
    <CapabilityForm />
  </Edit>
);
