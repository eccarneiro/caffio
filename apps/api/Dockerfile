# Imagem única da API. O mesmo artefato roda como `api` (HTTP), `worker` (filas) e `migrate`.
# Contexto de build: a raiz do monorepo.  docker build -f apps/api/Dockerfile .

FROM node:24-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Só os manifestos primeiro, para o cache do install sobreviver a mudanças de código.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @caffio/api...

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @caffio/shared build \
 && pnpm --filter @caffio/api build \
 && pnpm --filter @caffio/api deploy --prod /out

FROM node:24-slim AS runtime
ENV NODE_ENV=production
# O Prisma precisa do OpenSSL para o motor de migrations.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
