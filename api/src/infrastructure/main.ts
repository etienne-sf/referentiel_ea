import 'dotenv/config';
import { createServer } from 'node:http';
import { creerPrismaClient } from './prisma.js';
import { creerServeur } from './server.js';

const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('DATABASE_URL est requis.');
}

const prisma = creerPrismaClient(databaseUrl);
const yoga = creerServeur(prisma);
// graphql-yoga est conçu pour servir de handler de requête Node : il renvoie une
// Promise qu'il gère lui-même. Faux positif de no-misused-promises sur ce point.
// eslint-disable-next-line @typescript-eslint/no-misused-promises
const server = createServer(yoga);

const port = Number(process.env['PORT'] ?? 4000);
server.listen(port, () => {
  console.log(`API GraphQL prête sur http://localhost:${port}/graphql`);
});
