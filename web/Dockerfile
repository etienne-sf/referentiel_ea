# Build de l'IHM React-Admin puis service statique via nginx.
FROM node:24-slim AS build
RUN npm install -g pnpm@11.8.0
WORKDIR /app
COPY . .
RUN pnpm install --filter @referentiel-ea/web... --frozen-lockfile
# URL de l'API injectée au build (le navigateur tourne sur l'hôte).
ARG VITE_API_URL=http://localhost:4000/graphql
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm --filter @referentiel-ea/web build

FROM nginx:alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html
EXPOSE 80
