import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createApplicationCapabilityCoverage } from '../application/application-capability-coverage.js';
import { createCapabilityCatalog } from '../application/capability-catalog.js';
import { PrismaApplicationExistence } from '../adapters/outbound/persistence/prisma-application-existence.js';
import { PrismaCapabilityRepository } from '../adapters/outbound/persistence/prisma-capability-repository.js';
import { PrismaCoverageRepository } from '../adapters/outbound/persistence/prisma-coverage-repository.js';
import { PrismaSequenceCounter } from '../adapters/outbound/persistence/prisma-sequence-counter.js';
import { creerPrismaClient } from './prisma.js';

const url = process.env['DATABASE_URL'];
if (!url) {
  throw new Error('DATABASE_URL est requis pour le seed.');
}

const prisma = creerPrismaClient(url);

const applications = [
  {
    id: 'seed-crm',
    number: 'APP000001',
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
    number: 'APP000002',
    nom: 'Outil de paie',
    statut: 'En service',
    responsableMetier: 'Claire Bernard',
    criticiteMetier: 'Importante',
    techno: 'SAP',
    nombreUtilisateurs: '11–100',
  },
  {
    id: 'seed-portail-rh',
    number: 'APP000003',
    nom: 'Portail RH',
    statut: 'En projet',
    responsableMetier: 'Sophie Leroy',
    chefDeProjet: 'Paul Petit',
    criticiteMetier: 'Standard',
    nombreUtilisateurs: '> 1 000',
  },
];

const applicationCount = await prisma.application.count();
if (applicationCount === 0) {
  await prisma.application.createMany({ data: applications });
  // Le compteur APP continue après les numéros seedés (APP000001..3).
  await prisma.sysNumber.upsert({
    where: { scope: 'APP' },
    create: { scope: 'APP', next: applications.length + 1 },
    update: { next: applications.length + 1 },
  });
  console.log(`Seed : ${applications.length} applications d'exemple insérées.`);
} else {
  console.log(`Seed applications ignoré : ${applicationCount} déjà présentes.`);
}

const capabilityCount = await prisma.capability.count();
if (capabilityCount === 0) {
  const capabilityRepository = new PrismaCapabilityRepository(prisma);
  const catalog = createCapabilityCatalog({
    repository: capabilityRepository,
    counter: new PrismaSequenceCounter(prisma),
    generateSysId: () => randomUUID(),
    now: () => new Date(),
  });
  const coverage = createApplicationCapabilityCoverage({
    capabilityRepository,
    coverageRepository: new PrismaCoverageRepository(prisma, () => new Date()),
    applicationExistence: new PrismaApplicationExistence(prisma),
  });

  const relationClient = await catalog.createCapability({
    name: 'Gestion de la relation client',
  });
  const prospects = await catalog.createCapability({
    name: 'Gestion des prospects',
    parentId: relationClient.sysId,
  });
  await catalog.createCapability({ name: 'Gestion du support', parentId: relationClient.sysId });
  const finance = await catalog.createCapability({ name: 'Finance' });
  await catalog.createCapability({ name: 'Facturation', parentId: finance.sysId });
  await catalog.createCapability({ name: 'Ressources humaines' });

  // Couverture d'exemple : le CRM supporte « Gérer les prospects » (les autres sont en écart).
  const crm = await prisma.application.findUnique({
    where: { id: 'seed-crm' },
    select: { id: true },
  });
  if (crm !== null) {
    await coverage.linkApplicationToCapability('seed-crm', prospects.sysId);
  }

  console.log("Seed : capacités d'exemple + 1 lien de couverture insérés.");
} else {
  console.log(`Seed capacités ignoré : ${capabilityCount} déjà présentes.`);
}

await prisma.$disconnect();
