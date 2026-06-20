import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';

const racine = document.getElementById('root');
if (!racine) {
  throw new Error('Élément racine introuvable.');
}

ReactDOM.createRoot(racine).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
