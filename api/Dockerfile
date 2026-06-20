# Image API GraphQL (exécutée via tsx). Base Debian slim : glibc + openssl pour Prisma.
FROM node:24-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@11.8.0

WORKDIR /app
COPY . .
RUN pnpm install --filter @referentiel-ea/api... --frozen-lockfile
# DATABASE_URL placeholder : prisma.config.ts résout env() au chargement, même pour `generate`
# (qui ne se connecte pas). Au runtime, docker-compose injecte la vraie valeur.
RUN DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" \
  pnpm --filter @referentiel-ea/api exec prisma generate

WORKDIR /app/api
EXPOSE 4000

# Au démarrage : applique les migrations (sur données persistées), seed idempotent, puis sert l'API.
CMD ["pnpm", "run", "start:recette"]
