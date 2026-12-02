# Caff.io — Café especial por assinatura

Landing page de um clube de assinatura de café especial para **desenvolvedores, gamers e gente de tecnologia**. A página funciona como um filme guiado pelo scroll: começa com uma xícara sendo servida, mergulha no café, mostra a anatomia do grão e termina nos planos.

> _Seu código merece um café à altura._

## Rodar localmente

O repositório é um monorepo pnpm. Hoje ele tem a landing e a base do sistema que está sendo construído em fases (o plano está no `CLAUDE.md`).

Requisitos: Node 24, pnpm 12 e Docker.

```bash
cp .env.example .env
pnpm install
docker compose up -d --wait --build   # banco, Redis, Mailpit, landing, web, API e worker
# app web:  http://localhost:5173 (use localhost, não 127.0.0.1: a API confere a origem)
# paladar:  http://localhost:5173/descubra-seu-cafe (questionário público, sem login)
# landing:  http://localhost:8080
# API:      http://localhost:3000/health
# e-mails:  http://localhost:8025 (Mailpit)
docker compose down
```

Para desenvolver a API com recarga automática, suba só a infra e rode os processos no host:

```bash
pnpm infra:up
pnpm db:migrate
pnpm db:seed         # contas de teste: cliente@, operador@ e admin@caffio.dev (senha caffio-dev-123)
pnpm dev:api        # e, em outro terminal, pnpm dev:worker
```

O app web (`apps/web`) usa [Vite+](https://viteplus.dev). Com a API no host, rode-o com recarga automática:

```bash
vp run -F @caffio/web dev   # http://localhost:5173, repassando /api para a API
```

Se a API estiver em outra porta, defina `API_PROXY_TARGET` (por exemplo `http://localhost:3100`). O `vp dev` e o `web` do Compose usam a mesma porta: rode um ou o outro.

Verificações, as mesmas do CI:

```bash
pnpm check              # build + lint + format + typecheck + testes unitários
pnpm test:integration   # API contra Postgres e Redis reais, em containers
pnpm test:e2e           # Playwright no navegador; precisa da stack do Compose no ar
```

Na primeira vez, instale o navegador dos testes E2E com `pnpm --filter @caffio/web exec playwright install chromium`.

A landing não tem build nem dependência. Para abrir só ela, qualquer servidor estático serve:

```bash
python3 -m http.server 8000 --directory apps/landing
```

## Estrutura

```
apps/
  landing/            landing estática, sem frameworks
    index.html        página inteira: HTML + CSS + JS
    img/              imagens usadas pela página
    assets-src/       fotos originais, antes de recortar ou ampliar
    tools/            scripts Python de recorte (rembg) e ampliação (Real-ESRGAN)
  api/                API em NestJS + Prisma (processos api e worker)
  web/                app do cliente e do admin em React + Vite+ (login, 2FA, rotas por papel)
packages/
  shared/             schemas Zod e tipos compartilhados entre front e back
docker-compose.yml    infra local
CLAUDE.md             contexto completo: design, decisões, plano de fases
```

## Os atos da página

| #   | Ato              | O que acontece                                                                                        |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| 0   | Boot             | Tela de terminal conta de 0 a 100% conforme as imagens carregam                                       |
| 1   | A xícara         | Hero com a xícara sendo servida, vapor animado, grãos flutuando e um editor digitando `caffio.brew()` |
| 2   | O mergulho       | O scroll dá zoom até a superfície do café ocupar a tela; o manifesto acende palavra por palavra       |
| 3   | Anatomia do grão | O grão gira e linhas verde-limão desenham quatro anotações técnicas                                   |
| 4   | Como funciona    | Quatro "comandos" num trilho horizontal fixado, com grãos caindo                                      |
| 5   | Releases do mês  | Um café por perfil de paladar, como patch notes; a página muda para tema claro                        |
| 6   | Planos           | Lite / Pro / Max com alternância mensal/anual                                                         |
| 7   | Fechamento       | "Caffeine as a Service." gigante sobre a xícara                                                       |

## Stack

- Landing: HTML, CSS e JavaScript puros, com [Lenis](https://github.com/darkroomengineering/lenis) 1.1.13 via CDN para o scroll suave (opcional) e fontes Geist e Geist Mono, do Google Fonts
- Sistema (em construção): TypeScript strict, React + Vite+, NestJS, PostgreSQL + Prisma, Redis + BullMQ, Zod
- Qualidade: ESLint, Prettier, Vitest e GitHub Actions em todo PR

## Status

Protótipo. Preços (R$ 49 / 89 / 159), o lote do mês e a ficha do grão são **conteúdo de exemplo** e estão marcados assim na página. O botão de assinar não tem checkout conectado: o sistema de assinatura ainda não existe.
