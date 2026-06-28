import { useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { SaveButton, Toolbar, useRedirect, useResourceContext } from 'react-admin';
import { useFormState } from 'react-hook-form';

// Barre standard de TOUS les formulaires (socle technique, ADR 0014) :
// « Enregistrer » + « Fermer ». Fermer avec des modifications non enregistrées
// ouvre une pop-in (Enregistrer / Abandonner / Annuler). Pas de suppression
// physique (ADR 0010), donc pas de bouton « Supprimer ».
export const FormToolbar = () => {
  const redirect = useRedirect();
  const resource = useResourceContext();
  const { isDirty } = useFormState();
  const [open, setOpen] = useState(false);
  const saveRef = useRef<HTMLSpanElement>(null);

  const fermer = () => {
    if (isDirty) {
      setOpen(true);
    } else {
      redirect('list', resource);
    }
  };

  const abandonner = () => {
    setOpen(false);
    redirect('list', resource);
  };

  // Clique le vrai bouton Enregistrer de la barre (même flux que le clic
  // utilisateur). La pop-in est fermée d'abord : le Modal MUI rend la barre
  // inerte tant qu'il est ouvert, on clique donc au cycle de rendu suivant.
  const enregistrer = () => {
    setOpen(false);
    setTimeout(() => saveRef.current?.querySelector('button')?.click(), 0);
  };

  return (
    <Toolbar sx={{ gap: 1 }}>
      <span ref={saveRef}>
        <SaveButton label="Enregistrer" />
      </span>
      <Button onClick={fermer}>Fermer</Button>

      <Dialog open={open} onClose={() => setOpen(false)} transitionDuration={0}>
        <DialogTitle>Modifications non enregistrées</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Voulez-vous enregistrer vos changements avant de fermer ?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Annuler</Button>
          <Button color="error" onClick={abandonner}>
            Abandonner les modifications
          </Button>
          <Button variant="contained" onClick={enregistrer}>
            Enregistrer et fermer
          </Button>
        </DialogActions>
      </Dialog>
    </Toolbar>
  );
};
