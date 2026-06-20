import 'dotenv/config';
import { creerPrismaClient } from './prisma.js';

const url = process.env['DATABASE_URL'];
if (!url) {
  throw new Error('DATABASE_URL est requis pour le seed.');
}

const prisma = creerPrismaClient(url);

const exemples = [
  {
    id: 'seed-crm',
    nom: 'CRM commercial',
    statut: 'En service',
    responsableMetier: 'Jean Dupont',
    chefDeProjet: 'Marie Martin',
    criticiteMetier: 'Critique',
    techno: 'Salesforce',
    nombreUtilisateurs: '101–1 000',
    urlProd: 'https://crm.example.com',
    descriptionCourte: 'Gestion de la relation client',
  },
  {
    id: 'seed-paie',
    nom: 'Outil de paie',
    statut: 'En service',
    responsableMetier: 'Claire Bernard',
    criticiteMetier: 'Importante',
    techno: 'SAP',
    nombreUtilisateurs: '11–100',
  },
  {
    id: 'seed-portail-rh',
    nom: 'Portail RH',
    statut: 'En projet',
    responsableMetier: 'Sophie Leroy',
    chefDeProjet: 'Paul Petit',
    criticiteMetier: 'Standard',
    nombreUtilisateurs: '> 1 000',
  },
];

const nb = await prisma.application.count();
if (nb === 0) {
  await prisma.application.createMany({ data: exemples });
  console.log(`Seed : ${exemples.length} applications d'exemple insérées.`);
} else {
  console.log(`Seed ignoré : ${nb} application(s) déjà présentes.`);
}

await prisma.$disconnect();
