# CLAUDE.md — Caff.io

Contexto para continuar este projeto. Leia antes de mudar qualquer coisa.

## O projeto

**Caff.io** é um clube de assinatura mensal de café especial para **desenvolvedores, programadores, gamers e gente de tecnologia**. Esta pasta contém só a landing page. A referência de estilo é o [oryzo.ai](https://oryzo.ai/) do estúdio Lusion: página guiada pelo scroll, objeto como protagonista e humor seco no texto.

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

## Design

### Cores (variáveis CSS em `:root`)

| Variável | Escuro (padrão) | Claro (`html.light`, só no Release) | Uso |
|---|---|---|---|
| `--bg` | `#07080A` | `#E8EAED` | fundo grafite quase preto / cinza claro frio |
| `--ink` | `#F3F4F2` | `#0A0B0D` | texto |
| `--mut` | `#8D939C` | `#535963` | texto secundário |
| `--acc` | `#C4F82A` | `#3A6600` | **verde-limão elétrico**, a cor de sinal da marca |
| `--on-acc` | `#07080A` | `#F3F4F2` | texto sobre o verde |
| `--line` | `rgba(243,244,242,.1)` | `rgba(10,11,13,.12)` | bordas e grid |
| `--card` | `rgba(17,19,23,.62)` | `rgba(255,255,255,.55)` | cards com blur |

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

## Roteiro dos atos (`index.html`)

O motor é **um loop único com `requestAnimationFrame`** no fim do script. Cada cena longa é uma `section.scene` alta com um `.sticky` (100vh) dentro, e o progresso `p` (0 a 1) vem de `prog(el)`. As animações usam `seg(p, início, fim)` para mapear trechos do scroll. **Não há GSAP**: tudo é JS próprio, de propósito, para não depender de CDN.

| Ato | Seletor | Altura | O que o scroll controla |
|---|---|---|---|
| 0 Boot | `#boot` | overlay | % real de imagens carregadas; abre com `clip-path`; mínimo de 1,5s, máximo de 6s |
| 1+2 Xícara e mergulho | `#act1` | 360vh | zoom da `#cup` de 1x a 6x em torno da superfície do café (`SX=.496, SY=.449` da imagem 3200×1793); o texto some (p .03–.2); `.surface` (crema em gradiente) cobre a tela (p .42–.62); o manifesto acende (p .6–.94); vapor em `<canvas id="steam">` (sprites radiais, `screen`); 7 grãos `.fl` com parallax |
| Faixa | `.mq` | — | marquee CSS: Foco · Deploy · Ranked · Nightly build · Hotfix · Overclock |
| 3 Anatomia | `#anatomia` | 300vh | `#abean` gira de -26° a 8°; 4 rótulos `.lbl` acendem em `TH=[.12,.3,.48,.66]`; linhas SVG partem de pontos do grão (`PTS`, em fração da imagem) e acompanham a rotação |
| 4 Como funciona | `#como` | calculada (largura do trilho) | `.track` desliza na horizontal; 10 grãos `.fall` caem; o fundo `macro.jpg` dá zoom; cada `.step` ganha um grão `.pop` ao entrar |
| 5 Release | `#release` | normal | tema claro; 3 grãos `.rb` com parallax; barras e contadores animam ao entrar |
| 6 Planos | `#planos` | normal | alternância mensal/anual (anual = 15% off, `Math.round(preço*.85)`); seleção de plano; o toast avisa que o checkout é protótipo |
| FAQ | `details` | normal | nativo, acessível |
| 7 Fechamento | `footer.cta` | 100svh | "Caffeine as a Service." sobre `cup.jpg` com máscara |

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

| Arquivo | Origem | Tratamento |
|---|---|---|
| `img/cup.jpg` | `assets-src/xicara-original.jpg` (gerada pelo dono com Gemini, 1371×768) | Real-ESRGAN x4 → reduzida para 3200×1793, JPEG q82 |
| `img/bean.webp` | `assets-src/grao-macro.png` | fundo removido (rembg `isnet-general-use` + alpha matting), envoltória convexa para limpar a borda, 1000px |
| `img/b1,b2,b3,b5.webp` | `assets-src/graos-caindo.jpg` | `tools/recortar_graos.py`; `b4` foi descartado por trazer um pedaço do grão vizinho |
| `img/macro.jpg` | `assets-src/graos-macro-escuro.jpg` | só recompressão |

- **Não use** a foto da embalagem "COFF" que o dono mostrou como referência: é a marca de outra empresa.
- Confirme a licença das fotos de grãos (banco de imagens) antes de publicar o site de verdade.
- Imagens remotas não são usadas; tudo é servido de `img/`.

## Regras do código

- Um arquivo só (`index.html`), sem build. Mantenha assim, a menos que o dono peça um framework.
- Script no fim do `<body>`, dentro de `{ }`. Textos fixos ficam no HTML, não no JS.
- Acessibilidade: botões reais, `aria-pressed` nos toggles, `aria-hidden` em decoração, foco visível em verde, contraste mínimo de 4.5:1, alvos de 44px ou mais.
- Ao trocar a imagem da xícara, atualize `IW`, `IH`, `SX` e `SY` no loop (posição da superfície do café na imagem) e o `width`/`height` do `#cup`.

## Ideias para os próximos passos

- **Vídeo do café sendo servido** em câmera lenta (5–8s) → extrair os quadros → tocar no `<canvas>` conforme o scroll, como nos sites da Apple. É o maior salto possível no ato 1.
- Editor do hero "compilando" junto com o scroll, enquanto a xícara se enche.
- Checkout real (Stripe, Pagar.me ou Mercado Pago) e painel de assinatura (pausar, trocar moagem).
- Quiz "qual é sua build?" (dev noturno, gamer de maratona, early bird) que sugere o plano.
- Easter egg: o código Konami libera um cupom.
- Página de release por mês, com changelog do lote.
- Verificar o domínio caff.io e o registro da marca no INPI.
