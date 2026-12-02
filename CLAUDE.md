# CLAUDE.md — Caff.io

Contexto para continuar este projeto. Leia antes de mudar qualquer coisa.

O repositório é um **monorepo pnpm**. A landing vive em `apps/landing/` e o sistema por trás dela (API, área do cliente, admin) está sendo construído em fases: veja [Sistema](#sistema-monorepo) no fim deste arquivo. As seções de design, atos, textos e imagens abaixo descrevem a landing, e os caminhos delas são relativos a `apps/landing/`.

## O projeto

**Caff.io** é um clube de assinatura mensal de café especial para **desenvolvedores, programadores, gamers e gente de tecnologia**. A landing page fica em `apps/landing/`. A referência de estilo é o [oryzo.ai](https://oryzo.ai/) do estúdio Lusion: página guiada pelo scroll, objeto como protagonista e humor seco no texto.

- Idioma do site: **português do Brasil** (`lang="pt-BR"`). Escreva todo texto novo em pt-BR.
- Tom: **premium, chique e tecnológico**, com piadas de dev pontuais e nunca gritadas. O dono escolheu premium em vez de zoeiro/satírico.
- O dono gostou de tudo o que foi feito até aqui e pediu para **não descartar** o trabalho anterior ao evoluir a página.

## Como chegamos aqui (histórico)

1. Brainstorm de nomes. O escolhido foi **Caff.io**: lembra I/O (input/output), já funciona como domínio e soa como startup de tech. Outros finalistas: Grind Coffee, Respawn Coffee, Brewfork, Commit Coffee, 404 Coffee, Stack Brew.
2. Primeira versão num canvas de design (paleta creme/caramelo, serif). O dono achou as cores pouco modernas.
3. Página independente com grão 3D procedural em Three.js. O grão não parecia real.
4. O grão foi trocado por uma foto real recortada, e a paleta mudou para grafite + verde-limão. Ficou "esquisito": um grão sozinho, rolando pela página o tempo todo.
5. **Versão atual:** a página virou uma história em atos (boot → xícara → mergulho → anatomia → como funciona → release → planos → fechamento). O grão só aparece onde tem propósito.
6. A xícara foi trocada por uma imagem melhor e ampliada 4x com Real-ESRGAN. Um recorte de grão com defeito (`b4`) foi removido.
7. O dono decidiu construir o sistema completo (assinatura, painel, admin, perfil de paladar). O repositório virou monorepo e a landing foi movida para `apps/landing/` sem mudar nada.
8. Fase 4 do sistema: a landing ganhou o CTA "Descubra seu café" (no hero, no lugar de "Conhecer o grão", e no fechamento) e o ato 5 passou a falar em "Releases do mês", um por perfil de paladar. Design e animações não mudaram.

## Design

### Cores (variáveis CSS em `:root`)

| Variável   | Escuro (padrão)        | Claro (`html.light`, só no Release) | Uso                                               |
| ---------- | ---------------------- | ----------------------------------- | ------------------------------------------------- |
| `--bg`     | `#07080A`              | `#E8EAED`                           | fundo grafite quase preto / cinza claro frio      |
| `--ink`    | `#F3F4F2`              | `#0A0B0D`                           | texto                                             |
| `--mut`    | `#8D939C`              | `#535963`                           | texto secundário                                  |
| `--acc`    | `#C4F82A`              | `#3A6600`                           | **verde-limão elétrico**, a cor de sinal da marca |
| `--on-acc` | `#07080A`              | `#F3F4F2`                           | texto sobre o verde                               |
| `--line`   | `rgba(243,244,242,.1)` | `rgba(10,11,13,.12)`                | bordas e grid                                     |
| `--card`   | `rgba(17,19,23,.62)`   | `rgba(255,255,255,.55)`             | cards com blur                                    |

- O **marrom vem só das fotos**. Não adicione marrom/caramelo/creme na interface: essa paleta foi rejeitada.
- O verde-limão é a única cor de destaque. No tema claro ele vira `#3A6600` para manter o contraste.
- Alternativa já sugerida, caso o dono queira testar: azul elétrico `#3D7BFF`.
- O tema claro é ligado por JS (`html.light`) só enquanto a seção `#release` está no centro da tela, e as cores transicionam em 0,9s.

### Tipografia

- **Geist** (300–600) para títulos e corpo. Títulos em peso 500 com `letter-spacing:-.05em` (bem apertado).
- **Geist Mono** para terminal, editor, rótulos técnicos e números.
- Destaques nos títulos usam `<em>`, que é renderizado como texto verde-limão sem itálico.

### Elementos de interface

- Grid fino de linhas no fundo do hero, cursor circular customizado com `mix-blend-mode:difference` (só em ponteiro fino), botões com efeito magnético (`.mag`), toast para feedback.
- Ponto verde pulsando no logo: `Caff<span class="dot"></span>io`.
- Títulos com a classe `data-split` são quebrados em palavras e sobem palavra por palavra quando entram na tela (IntersectionObserver).

## Roteiro dos atos (`apps/landing/index.html`)

O motor é **um loop único com `requestAnimationFrame`** no fim do script. Cada cena longa é uma `section.scene` alta com um `.sticky` (100vh) dentro, e o progresso `p` (0 a 1) vem de `prog(el)`. As animações usam `seg(p, início, fim)` para mapear trechos do scroll. **Não há GSAP**: tudo é JS próprio, de propósito, para não depender de CDN.

| Ato                   | Seletor      | Altura                        | O que o scroll controla                                                                                                                                                                                                                                                                                     |
| --------------------- | ------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Boot                | `#boot`      | overlay                       | % real de imagens carregadas; abre com `clip-path`; mínimo de 1,5s, máximo de 6s                                                                                                                                                                                                                            |
| 1+2 Xícara e mergulho | `#act1`      | 360vh                         | zoom da `#cup` de 1x a 6x em torno da superfície do café (`SX=.496, SY=.449` da imagem 3200×1793); o texto some (p .03–.2); `.surface` (crema em gradiente) cobre a tela (p .42–.62); o manifesto acende (p .6–.94); vapor em `<canvas id="steam">` (sprites radiais, `screen`); 7 grãos `.fl` com parallax |
| Faixa                 | `.mq`        | —                             | marquee CSS: Foco · Deploy · Ranked · Nightly build · Hotfix · Overclock                                                                                                                                                                                                                                    |
| 3 Anatomia            | `#anatomia`  | 300vh                         | `#abean` gira de -26° a 8°; 4 rótulos `.lbl` acendem em `TH=[.12,.3,.48,.66]`; linhas SVG partem de pontos do grão (`PTS`, em fração da imagem) e acompanham a rotação                                                                                                                                      |
| 4 Como funciona       | `#como`      | calculada (largura do trilho) | `.track` desliza na horizontal; 10 grãos `.fall` caem; o fundo `macro.jpg` dá zoom; cada `.step` ganha um grão `.pop` ao entrar                                                                                                                                                                             |
| 5 Release             | `#release`   | normal                        | tema claro; 3 grãos `.rb` com parallax; barras e contadores animam ao entrar                                                                                                                                                                                                                                |
| 6 Planos              | `#planos`    | normal                        | alternância mensal/anual (anual = 15% off, `Math.round(preço*.85)`); seleção de plano; o toast avisa que o checkout é protótipo                                                                                                                                                                             |
| FAQ                   | `details`    | normal                        | nativo, acessível                                                                                                                                                                                                                                                                                           |
| 7 Fechamento          | `footer.cta` | 100svh                        | "Caffeine as a Service." sobre `cup.jpg` com máscara                                                                                                                                                                                                                                                        |

**Celular (< 800px):** o trilho do "Como funciona" vira lista vertical, a anatomia (< 1000px) vira layout empilhado sem linhas, o editor do hero some e os grãos flutuantes ficam menores e só na metade de baixo.

**Movimento reduzido:** `prefers-reduced-motion` desliga Lenis, idle e transições; as cenas continuam respondendo só ao scroll do usuário.

## Textos (copy)

- Hero: **"Seu código merece um café à altura."** / "Café especial para quem transforma cafeína em combustível para grandes ideias. Torrado sob demanda, na sua porta todo mês." (texto do dono)
- Manifesto: "Todo grande projeto começou com um café ruim. A gente resolveu a segunda parte: grão fresco, torra precisa e zero bugs na sua xícara."
- Como funciona: `$ caffio init` → `config` → `roast` → `run`
- Fechamento: **"Caffeine as a Service."**
- Outros slogans do brainstorm: "Input: café. Output: código.", "Seu I/O favorito.", "Compile ideias. Comece pelo café.", "Bom dia é só depois do primeiro request."
- Planos: **Lite** 250g (1 café) · **Pro** 500g (2 cafés, recomendado) · **Max** 1kg (microlotes + item de setup)

**Conteúdo de exemplo**, marcado como tal na página, que precisa virar dado real: preços R$ 49/89/159, lote "Mantiqueira Natural" (Sul de Minas, Catuaí Amarelo, natural, 1.250 m), notas de sabor, barras Foco/Corpo/Doçura/Acidez, ficha da anatomia, respostas do FAQ. Não invente depoimentos, números ou selos.

## Imagens

| Arquivo                | Origem                                                                   | Tratamento                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `img/cup.jpg`          | `assets-src/xicara-original.jpg` (gerada pelo dono com Gemini, 1371×768) | Real-ESRGAN x4 → reduzida para 3200×1793, JPEG q82                                                         |
| `img/bean.webp`        | `assets-src/grao-macro.png`                                              | fundo removido (rembg `isnet-general-use` + alpha matting), envoltória convexa para limpar a borda, 1000px |
| `img/b1,b2,b3,b5.webp` | `assets-src/graos-caindo.jpg`                                            | `tools/recortar_graos.py`; `b4` foi descartado por trazer um pedaço do grão vizinho                        |
| `img/macro.jpg`        | `assets-src/graos-macro-escuro.jpg`                                      | só recompressão                                                                                            |

- **Não use** a foto da embalagem "COFF" que o dono mostrou como referência: é a marca de outra empresa.
- Confirme a licença das fotos de grãos (banco de imagens) antes de publicar o site de verdade.
- Imagens remotas não são usadas; tudo é servido de `img/`.

## Regras do código da landing

- Um arquivo só (`apps/landing/index.html`), sem build. Mantenha assim, a menos que o dono peça um framework.
- A landing foi movida para `apps/landing/` **sem alterações** e fica fora do ESLint e do Prettier (`.prettierignore`), para não ser reformatada.
- Script no fim do `<body>`, dentro de `{ }`. Textos fixos ficam no HTML, não no JS.
- Acessibilidade: botões reais, `aria-pressed` nos toggles, `aria-hidden` em decoração, foco visível em verde, contraste mínimo de 4.5:1, alvos de 44px ou mais.
- Ao trocar a imagem da xícara, atualize `IW`, `IH`, `SX` e `SY` no loop (posição da superfície do café na imagem) e o `width`/`height` do `#cup`.

## Ideias para a landing

- **Vídeo do café sendo servido** em câmera lenta (5–8s) → extrair os quadros → tocar no `<canvas>` conforme o scroll, como nos sites da Apple. É o maior salto possível no ato 1.
- Editor do hero "compilando" junto com o scroll, enquanto a xícara se enche.
- Easter egg: o código Konami libera um cupom.
- Página de release por mês, com changelog do lote.
- Verificar o domínio caff.io e o registro da marca no INPI.

Checkout, painel de assinatura e o quiz de perfil saíram desta lista: agora fazem parte do plano do sistema, abaixo.

## Sistema (monorepo)

### Estrutura

```
apps/landing     landing estática (HTML/CSS/JS puro), servida por nginx no Compose
apps/web         React 19 + Vite+ + TypeScript + React Router 8 + TanStack Query; cliente e admin no mesmo app
apps/api         NestJS 12 + Prisma 7; uma imagem, três comandos: api (HTTP), worker (BullMQ) e migrate
packages/shared  schemas Zod, tipos e funções puras usados por web e api
```

### Comandos

- `pnpm install`, depois `pnpm check` (build + lint + format + typecheck + testes unitários). O build vem primeiro porque gera o client do Prisma e o `dist` do shared, que o lint com tipos usa.
- `pnpm test:integration`: testes da API contra Postgres e Redis reais (Testcontainers). Precisa do Docker rodando.
- `docker compose up -d --wait --build`: sobe **tudo**, com `migrate`, `api` (3000), `worker` e `web` (5173) em container.
- `pnpm infra:up`: sobe só a infra (Postgres 5432, Redis 6379, Mailpit 1025/8025, landing 8080) para rodar a API no host com `pnpm dev:api` e `pnpm dev:worker`. Não use os dois modos ao mesmo tempo: a porta 3000 conflita.
- `pnpm db:seed`: cria as contas de desenvolvimento (ver Autenticação).
- Se a porta 3000 estiver ocupada, suba o Compose com `API_PORT=3100`.
- `pnpm db:migrate`: cria e aplica uma migration em desenvolvimento. Migrations são versionadas em `apps/api/prisma/migrations` e nunca editadas depois de mergeadas.
- Todas as portas ficam presas em `127.0.0.1`.
- Node 24 (`.node-version`), pnpm 12, TypeScript 6.0. O TypeScript 7 ainda não é aceito pelo `typescript-eslint`; não suba a versão sem conferir isso.
- O pnpm 12 bloqueia scripts de instalação por padrão. A lista liberada fica em `allowBuilds`, no `pnpm-workspace.yaml`.
- **Vite+** (`vp` 1.8, instalado em dezembro de 2026): o `apps/web` usa Vite+ para dev, build e testes. Vale a regra global da máquina: chamar `vp` pelo nome, um agente por vez. Nesta máquina, rode os scripts do web com `vp run -F @caffio/web <script>` e os comandos da raiz que passam pelo web (`pnpm check`, `pnpm build`, `pnpm test`) com `vplock run -- pnpm check`, porque o pnpm chama o `vp` local e pula a fila. O instalador do Vite+ reescreve o `.zshrc`/`.bashrc`: a linha do vp-lock precisa continuar sendo a última.
- `vp run -F @caffio/web dev`: app web em http://localhost:5173, com `/api` repassado para a API (`API_PROXY_TARGET`, padrão `http://localhost:3000`). Usa a mesma porta do `web` do Compose: um ou o outro.
- `pnpm test:e2e`: Playwright contra a stack inteira do Compose (precisa de `docker compose up -d --wait --build`). A suíte zera os contadores de limite (`rl:*`) do Redis local antes de rodar.

### Convenções da API (`apps/api`)

- **ESM de ponta a ponta** (o Nest 12 é ESM). Imports relativos levam `.js`.
- **Prisma 7**: o client é gerado em `src/generated/prisma` (fora do git; `prisma generate` roda dentro de `build`, `typecheck` e `test:integration`). A conexão usa o adapter `@prisma/adapter-pg` e a URL vem de `prisma.config.ts`, não do schema. Tabelas e colunas em `snake_case` via `@map`; IDs em UUID v7.
- **Ambiente**: tudo passa por `src/config/env.ts` (Zod) e é injetado com `@Inject(ENV) env: Env`. Não leia `process.env` em outro lugar. Variável nova entra também no `.env.example` e no `docker-compose.yml`.
- **Erros**: lance `AppError(code, status, mensagem)` quando a mensagem pode ir para o cliente. Qualquer outra exceção vira 500 genérico. Todo erro sai como `{ error: { code, message, details?, requestId } }`, e o schema desse formato está em `@caffio/shared`.
- **Validação**: `new ZodValidationPipe(schema)` com schemas de `@caffio/shared`.
- **Logs**: pino em JSON. O mascaramento está em `src/common/logging/redaction.ts`: por nome de campo (`email`, `cpf`, `phone`, `password`, `token`...) e por conteúdo (e-mails e CPFs em qualquer texto). A query string nunca é logada. Campo sensível novo entra nessa lista.
- **Rotas**: tudo sob `/api`, menos `/health` (prontidão: banco e Redis; 503 se algum cair) e `/health/live`.
- **Processos**: `CoreModule` é a base comum; `AppModule` é o HTTP e `WorkerModule` são as filas. Processors de fila entram só no `WorkerModule`.
- **E-mail**: a API só enfileira (`EmailQueue.enqueue`), o worker renderiza (React Email, em `src/email/templates`) e envia. O adapter é SMTP (`EMAIL_SENDER`), que serve para Mailpit, Resend e SES: trocar de provedor é trocar a `SMTP_URL`. E-mail novo = um item em `emailJobSchema` + um `case` em `templates/index.tsx`.
- **Testes**: unitários ao lado do código (`src/**/*.test.ts`); integração em `test/integration`, sempre com `createApp()`, que usa a mesma `configureApp` da produção. Para exercitar o pipeline HTTP sem criar endpoint de produção, registre um controller de teste, como em `http.test.ts`. O Vitest usa SWC porque o Nest precisa dos metadados de decorators.

### App web (`apps/web`)

- **Uma origem só**: o navegador fala apenas com `http://localhost:5173`. Em desenvolvimento o `vp dev` repassa `/api`; no Compose (e em produção) quem faz isso é o nginx da imagem `caffio-web`. Abra sempre por `localhost`, que é o `WEB_ORIGIN`: por `127.0.0.1` a API recusa a origem.
- **Lint e formatação são os da raiz** (ESLint + Prettier, com `react-hooks` e `jsx-a11y` para o web). O `vp lint`/`vp fmt` não são usados, para o repositório ter um linter só. Typecheck com `tsc` (TypeScript 6).
- **Testes**: unitários com `vp test` (Vitest embutido; importe de `vite-plus/test`), happy-dom e Testing Library, ao lado do código. `src/test/helpers.tsx` tem a API falsa (`fakeApi`) e o `renderRoutes`, que monta as rotas reais em modo estrito. E2E em `apps/web/e2e`.
- **Cliente da API** (`src/lib/api.ts`): toda chamada passa por ele. Busca o token CSRF sob demanda, envia nas mutações e repete uma vez se a API responder `CSRF_INVALID`. Respostas são validadas com os schemas do shared; erro vira `ApiError` com o `code` da API. Não use `fetch` direto.
- **Sessão** (`src/auth/session.ts`): `useSession()` lê `GET /api/auth/me` pelo TanStack Query (chave `sessionKey`). Qualquer chamada que volte `UNAUTHENTICATED` zera a sessão e `MFA_REQUIRED` a recarrega (`src/lib/query-client.ts`), e os guards reagem sozinhos.
- **Rotas** (`src/router.tsx`): os caminhos vêm de `webRoutes`, no shared. `RequireSession` protege por login, 2FA concluído e papel (`roles`); `GuestOnly` cobre login e cadastro. Os guards só evitam telas que dariam erro: **a autorização de verdade é a da API**. Rota nova de área logada entra sob `RequireSession`.
- **Destino pós-login**: a página pedida vai em `location.state.from` e passa por `safeInternalPath`, que só aceita caminhos internos. Nunca redirecione para um valor vindo da URL sem ele.
- **Tokens de e-mail**: `useHashToken()` lê o `#token=` e limpa a barra de endereço na hora. Tokens são de uso único e o modo estrito roda efeitos duas vezes: chamadas disparadas ao montar a tela usam uma trava com `useRef`.
- **Formulários**: sem biblioteca. Valida com o schema Zod do shared antes de enviar (`zodFieldErrors`) e mostra os erros por campo da API (`apiFieldErrors`). Campos usam `TextField`, que liga rótulo, erro e dica por `aria-*`.
- **Estilo**: CSS puro em `src/styles.css`, com as mesmas variáveis da landing. **Sem `style=""` no JSX**: a CSP do nginx (`apps/web/nginx/security-headers.conf`) só aceita scripts, estilos e fontes da própria origem. As fontes Geist vêm de `@fontsource-variable`, não do Google Fonts. `--err` é a única cor fora da paleta, só para erro.
- **QR code do 2FA** é gerado no navegador (`uqr`); o segredo não passa por serviço externo.
- **Placeholders**: `/conta` e `/admin` têm só a casca e dizem que o conteúdo ainda não existe. Não coloque dados fictícios neles.

### Fluxo de trabalho

- **Uma fase por vez**, cada uma na branch `fase-N-nome`, com PR ao final e CI verde. Não comece a fase seguinte sem o dono aprovar.
- Atualize este arquivo no PR de cada fase com as decisões tomadas.
- Textos de interface em pt-BR. Código e identificadores em inglês; valores de enum de domínio em português (`CLIENTE`, `MENSAL`), como em `packages/shared`.

### Autenticação e autorização (`apps/api/src/auth`)

- **Toda rota nasce protegida.** Três guards globais, nesta ordem: CSRF, limite por IP e sessão. As exceções são explícitas: `@Public()`, `@AllowPendingMfa()`, `@Roles(...)`, `@SkipCsrf()` (só para webhooks) e `@RateLimit(...)`. O contexto chega com `@Auth() auth: AuthContext`.
- **Sessão**: cookie `caffio_sid` (httpOnly, SameSite=Lax; em HTTPS ganha Secure e o prefixo `__Host-`). O Redis guarda só o hash do ID. Expira com 7 dias sem uso ou 30 dias no total. O usuário é relido do banco a cada requisição, então mudar o papel vale na hora.
- **CSRF**: o front chama `GET /api/auth/csrf` e repete o token no cabeçalho `x-csrf-token` em toda requisição que altera estado. A API também recusa `Origin` diferente de `WEB_ORIGIN`.
- **Sem enumeração de contas**: cadastro, link mágico e "esqueci a senha" respondem sempre igual. A diferença só aparece no e-mail. Por isso **o cadastro não faz login**: a pessoa entra ao clicar no link de confirmação. Enquanto a conta não é confirmada, um novo cadastro com o mesmo e-mail substitui a senha.
- **Tokens de e-mail** (confirmação 24h, link mágico 15min, redefinição 30min): 256 bits, uso único, só o hash no banco, e um novo invalida o anterior. Vão no fragmento da URL (`#token=`), que não chega a servidores nem a logs. As rotas do front que os recebem estão em `webRoutes`, no shared.
- **2FA TOTP**: obrigatório para `OPERADOR` e `ADMIN`, opcional para `CLIENTE`. Login por senha ou link mágico nunca conclui o segundo fator. Enquanto ele está pendente (`mfa` diferente de `OK`), só respondem as rotas de 2FA, `me` e `logout`. O segredo fica cifrado (AES-256-GCM, `TOTP_ENCRYPTION_KEY`), cada código vale uma vez e há 10 códigos de recuperação. Equipe não pode desligar o 2FA.
- **Limites**: 10 senhas erradas por e-mail em 15min, 5 códigos de 2FA errados em 5min, 3 e-mails de cada tipo por endereço em 15min, além dos limites por IP em cada rota pública.
- **Senhas**: argon2id (`@node-rs/argon2`), mínimo de 10 caracteres, sem regra de composição. Trocar ou redefinir a senha derruba as outras sessões e avisa por e-mail.
- **Primeiro admin**: a pessoa se cadastra pelo site e é promovida com `node dist/cli/set-role.js <email> ADMIN`. Não existe rota para isso.
- **Seed** (`pnpm db:seed`, só fora de produção): `cliente@`, `operador@` e `admin@caffio.dev`, senha `caffio-dev-123`.
- **Ainda não feito**: o consentimento de marketing no cadastro (entra com `Consent`, na fase de notificações) e o log de auditoria de eventos de login (entra com `AuditLog`, na base do admin).

### Decisões de arquitetura

- **Sessão em cookie** httpOnly + Secure + SameSite=Lax com ID opaco e estado no Redis. Não usamos JWT: o front é próprio e fica na mesma origem, e a sessão no servidor dá revogação imediata.
- **API na mesma origem do web** (`/api` via proxy). CSRF: SameSite + checagem de `Origin` + token double-submit nas mutações.
- **O ciclo de cobrança é nosso**, não do gateway: geramos a `Invoice` de cada período e o gateway só cobra. Isso mantém o gateway trocável.
- **Cobrança e entrega são desacopladas**: o plano anual gera 1 fatura e 12 pedidos.
- **Webhooks em duas etapas**: autentica, grava em `WebhookEvent` (único por `provider + externalId`), responde 200; um job processa consultando o estado real na API do provedor. Reprocessar é reexecutar o job.
- **Um só validador: Zod**, vindo de `packages/shared`. Sem class-validator.
- **Testes com Vitest** em todo o monorepo; integração da API com Testcontainers; E2E com Playwright.
- **Dinheiro em centavos inteiros**; datas em UTC; regras de ciclo em `America/Sao_Paulo`.
- Senhas com argon2id. RBAC `CLIENTE`, `OPERADOR`, `ADMIN`. **2FA TOTP obrigatório para ADMIN e OPERADOR.**
- Nunca armazenar dados de cartão: só referência do token, bandeira, 4 últimos dígitos e validade.
- Segredos só em variáveis de ambiente. `.env` é ignorado pelo git; mantenha o `.env.example` em dia.

### Integrações (cada uma atrás de um adapter)

| Área      | Escolha                                | Observações                                                                                                                                                                                                         |
| --------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pagamento | **Asaas** (sandbox nos testes)         | Decisão do dono. A integração real (cartão tokenizado, Pix Automático, webhooks) e o checkout ficam na **última fase antes do lançamento**. Até lá, tudo roda no gateway falso atrás da interface `PaymentGateway`. |
| Frete     | **Melhor Envio**                       | Sem contrato nem volume mínimo, várias transportadoras. Correios direto só quando o volume justificar.                                                                                                              |
| E-mail    | **Resend** + React Email               | Mailpit em desenvolvimento.                                                                                                                                                                                         |
| WhatsApp  | **WhatsApp Business Cloud API** (Meta) | Só templates de utilidade aprovados; opt-in explícito e opt-out por "SAIR".                                                                                                                                         |
| Deploy    | **Fly.io**, em fase futura             | Por enquanto só Docker.                                                                                                                                                                                             |

### Regras de negócio já decididas

- **Pix**: um Pix novo a cada ciclo, com cartão como caminho preferido, até o Pix Automático entrar com o Asaas.
- **Frete incluso** no preço do plano.
- **Calendário**: lote único mensal com data de corte, não ciclo individual por data de assinatura.
- **Troca de plano** vale a partir do próximo ciclo, sem proporcional.
- Os botões "Assinar" da landing passam a apontar para o app na fase da assinatura (troca de link, sem mexer no design).

### Perfil de paladar (prioridade alta)

Objetivo: nunca mandar um café frutado e cítrico para quem gosta de achocolatado.

- **Questionário** público, sem login, também aberto pela landing (CTA "Descubra seu café"). Cerca de 7 perguntas visuais em cards, sem jargão e explicando os termos: método de preparo (define a moagem), puro ou com leite, até 2 sabores preferidos (chocolate, caramelo, castanhas, frutas vermelhas, cítricos, floral), acidez (explicar que acidez não é azedo), corpo, nível de aventura e xícaras por dia (sugere o plano). As respostas ficam no `localStorage` e são vinculadas ao usuário no cadastro.
- **Resultado**: perfil **Clássico, Equilibrado, Frutado ou Explorador**, com explicação curta e plano e moagem sugeridos, tudo editável.
- **Modelo**: `TasteProfile` versionado (respostas + vetor com notas de 0 a 10 em acidez, corpo, doçura e famílias de sabor) e lista de exclusões ("nunca me envie"). Cada `Lot` do catálogo recebe os mesmos atributos sensoriais, cadastrados pelo admin.
- **Ciclo mensal com vários lotes**, um por perfil. A alocação escolhe o lote mais próximo do vetor do assinante e respeita as exclusões. No Pro são 2 cafés: o do perfil e o vizinho mais próximo. O assinante vê o café alocado e pode trocar até a data de corte. O admin vê a distribuição por lote, para planejar a torra, e pode sobrescrever.
- **Feedback pós-entrega**: 👍/👎 e "mais ácido / menos ácido / acertou". Recalibra o vetor com peso pequeno e registra o histórico.
- **A pontuação e a alocação ficam em `packages/shared`**, como funções puras, com testes unitários cobrindo empate, lote esgotado, exclusão total e perfil Explorador.
- A landing passa a falar em **"releases do mês"** (um por perfil), mantendo o design atual.

#### Motor de paladar (`packages/shared/src/taste`), entregue na fase 4

- **Vetor** (`vector.ts`): `acidity`, `body`, `sweetness` e `flavors` (uma nota por família: `CHOCOLATE`, `CARAMELO`, `CASTANHAS`, `FRUTAS_VERMELHAS`, `CITRICOS`, `FLORAL`), tudo de 0 a 10. Perfil de assinante e ficha de lote usam o mesmo formato. `tasteDistance` é euclidiana ponderada (acidez 1,5; corpo 1,2; doçura 0,8; sabores 1) e `tasteMatch` devolve 0 a 100 para a interface.
- **Questionário** (`quiz.ts`): 7 respostas em `tasteAnswersSchema`. `TASTE_QUIZ_VERSION` sobe quando uma pergunta muda de sentido; resultado guardado com outra versão é descartado.
- **Perfil** (`profile.ts`): `buildTasteResult(respostas)` devolve perfil, vetor, moagem e plano sugeridos. Quem responde "me surpreenda" é **Explorador**, seja qual for o gosto; os demais ficam com o vetor de referência mais próximo (`PROFILE_ARCHETYPES`). Moagem vem do método de preparo; plano vem das xícaras por dia (cerca de 10 g por xícara).
- **Alocação** (`allocation.ts`): `allocateCycle(assinantes, lotes)` é pura e determinística. Atende por `priority` (menor primeiro; a fase 9 decide o que vira prioridade, a sugestão é a antiguidade da assinatura), um assinante por vez, consumindo estoque. Cada um recebe lotes diferentes na ordem de `rankLots` e, se faltar lote diferente, repete o melhor (`REPETIDO`).
- **Empate**: distância igual → ganha o lote escolhido para o perfil da pessoa → depois o menor id.
- **Exclusões**: um lote "tem" um sabor quando a nota chega a `EXCLUSION_THRESHOLD` (6). Lote excluído nunca é enviado: se as exclusões barram tudo, o resultado sai com `issue: 'EXCLUSAO_TOTAL'` e a decisão fica com o admin. Estoque insuficiente sai como `SEM_ESTOQUE`, com `missing`.
- **Explorador**: recebe primeiro o que não recebeu nos últimos ciclos (`recentLotIds`), depois o lote Explorador do ciclo, e só então o mais próximo do gosto. As exclusões valem para ele também.
- **`COFFEES_PER_PLAN`**: Lite 1, Pro 2 e **Max 4, provisório** (1 kg em pacotes de 250 g), até o dono decidir.
- O recálculo do vetor pelo feedback pós-entrega fica para a fase 12.

#### Questionário no web, entregue na fase 4

- Rotas públicas `/descubra-seu-cafe` e `/descubra-seu-cafe/resultado` (`webRoutes.tasteQuiz` e `tasteResult`), sem login e sem nenhuma chamada à API.
- Textos das perguntas e dos perfis em `apps/web/src/taste/content.ts`; a lógica é toda do shared.
- O resultado fica no `localStorage` (`caffio.paladar`) e o progresso em `caffio.paladar.rascunho`. Tudo que é lido de lá passa pelo schema (`src/taste/storage.ts`). O vínculo com a conta entra na fase 5.
- Plano e moagem são editáveis na tela de resultado; "Ajustar respostas" reabre o questionário preenchido.
- **Landing**: os links para o app levam `data-app="/caminho"`. O `href` do HTML aponta para `https://app.caff.io` (**domínio provisório**, a confirmar junto com o registro do caff.io) e um trecho do script troca para `http://localhost:5173` quando a landing roda local.

#### Persistência do paladar (`apps/api/src/taste`), entregue na fase 5

- **Rotas** (todas exigem sessão; não há parâmetro de usuário, cada um só mexe no seu): `GET /api/taste-profile` devolve `{ profile | null, exclusions }`; `PUT /api/taste-profile` recebe `{ version, answers, grind?, plan? }`; `PUT /api/taste-profile/exclusions` substitui a lista inteira.
- **A API nunca aceita perfil ou vetor do cliente**: recalcula tudo com `buildTasteResult` a partir das respostas.
- **`TasteProfile` é só inserção**: cada mudança grava uma revisão (`revision`, única por usuário) e o perfil atual é a de maior número. `source` diz se veio do `QUESTIONARIO` ou de uma `EDICAO` de moagem ou plano. Gravar o mesmo conteúdo não gera revisão. Ao comparar JSON vindo do banco, ordene as chaves: o `jsonb` não preserva a ordem.
- **`TasteExclusion`**: uma linha por sabor excluído. Não depende de ter respondido o questionário.
- **Vínculo no cadastro**: o `POST /api/auth/signup` aceita `taste` opcional e grava o perfil na mesma transação da conta. Assim ele chega mesmo quando a pessoa confirma o e-mail em outro aparelho. O recadastro de conta não confirmada apaga o perfil e as exclusões do pedido anterior; cadastro com e-mail já confirmado descarta o `taste` em silêncio.
- **Sincronização no web** (`useTasteSync`, em `src/taste/api.ts`, chamado pelo `AppLayout`): quem entra com um resultado guardado no navegador e sem perfil na conta tem o resultado gravado; se a conta já tem perfil, o da conta vale. Nos dois casos o `localStorage` é limpo depois.
- **Telas**: `/conta/paladar` (perfil, plano e moagem, "nunca me envie") e `/conta/paladar/questionario` (o mesmo `TasteQuizForm` do questionário público, gravando direto na conta).
- **Quando o questionário mudar** (`TASTE_QUIZ_VERSION`): as revisões antigas guardam `quizVersion`, mas `toSaved` valida as respostas com o schema atual. Subir a versão exige decidir o que fazer com os perfis antigos (migrar ou pedir para refazer) no mesmo PR.
- O enum `PlanCode` do banco (LITE, PRO, MAX) é o mesmo código que o catálogo de planos vai usar na fase 6.

### Modelo de dados (planejado)

- **Identidade**: `User`, `AuthToken`, `CustomerProfile`, `Address`, `Consent` (só inserção).
- **Paladar**: `TasteProfile` (versionado), `TasteExclusion`, `TasteFeedback`.
- **Catálogo**: `Plan`, `PlanPrice`, `Lot` (café com vetor sensorial).
- **Assinatura**: `Subscription`, `SubscriptionEvent`, `PaymentMethod`.
- **Cobrança**: `Invoice`, `Payment`, `Refund`.
- **Operação**: `Cycle`, `CycleLot` (lote do mês, perfil alvo, estoque), `Order`, `OrderItem` (lote alocado e origem: automática, cliente ou admin), `Shipment`, `TrackingEvent`.
- **Transversal**: `Notification`, `WebhookEvent`, `AuditLog` (só inserção), `DataRequest` (LGPD).

### Fases

| #      | Fase                                                                          | Estado    |
| ------ | ----------------------------------------------------------------------------- | --------- |
| 0      | Monorepo, tooling, CI, Compose                                                | Concluída |
| 1      | Base da API                                                                   | Concluída |
| 2      | Autenticação                                                                  | Concluída |
| 3      | Base do web                                                                   | Concluída |
| 4      | Paladar I: motor e questionário (inclui o CTA e "releases do mês" na landing) | Concluída |
| 5      | Paladar II: persistência e vínculo no cadastro                                | PR aberto |
| 6      | Assinatura com gateway falso (faturas e pagamentos completos)                 |           |
| 7      | Painel do cliente                                                             |           |
| 8      | Base do admin (auditoria, clientes, lotes, ciclo do mês)                      |           |
| 9      | Ciclo mensal e alocação                                                       |           |
| 10     | Frete (Melhor Envio)                                                          |           |
| 11     | Notificações (e-mail e WhatsApp)                                              |           |
| 12     | Feedback pós-entrega                                                          |           |
| 13     | Dashboard                                                                     |           |
| 14     | LGPD e endurecimento                                                          |           |
| 15     | Asaas e checkout (última antes do lançamento)                                 |           |
| Futuro | Deploy no Fly.io; emissão de NF-e                                             |           |

### Pendências que o dono ainda precisa decidir

- **NF-e**: enviar mercadoria como empresa exige nota fiscal e nenhuma integração escolhida emite. Falta escolher um emissor.
- **Plano Max**: quantos cafés entram na alocação (o Pro são 2). O código usa 4, provisório, em `COFFEES_PER_PLAN`.
- **Endereço do app em produção**: a landing aponta para `https://app.caff.io`, provisório.
- Plano anual: à vista ou parcelado, e a regra de reembolso no cancelamento.
- Pausar e pular: limite de meses.
- CNPJ, domínio e verificação da empresa na Meta: têm prazo externo, vale iniciar cedo.
- Preços, lotes e textos reais no lugar do conteúdo de exemplo; licença das fotos.
