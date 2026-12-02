# App web: build com Vite+ e nginx servindo os estáticos e repassando /api para a API.
# Contexto de build: a raiz do monorepo.  docker build -f apps/web/Dockerfile .

FROM node:24-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /repo

# Só os manifestos primeiro, para o cache do install sobreviver a mudanças de código.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter @caffio/web...

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @caffio/shared build \
 && pnpm --filter @caffio/web build

# Imagem sem root: o nginx escuta na 8080.
FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY apps/web/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY apps/web/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
