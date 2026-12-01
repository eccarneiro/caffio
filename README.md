# Caff.io — Café especial por assinatura

Landing page de um clube de assinatura de café especial para **desenvolvedores, gamers e gente de tecnologia**. A página funciona como um filme guiado pelo scroll: começa com uma xícara sendo servida, mergulha no café, mostra a anatomia do grão e termina nos planos.

> *Seu código merece um café à altura.*

## Rodar localmente

Não tem build nem dependência. É um único `index.html` com as imagens em `img/`.

```bash
# qualquer servidor estático serve
python3 -m http.server 8000
# abra http://localhost:8000
```

No VS Code, a extensão **Live Server** também funciona (botão "Go Live").

## Estrutura

```
index.html          página inteira: HTML + CSS + JS (sem frameworks)
img/
  cup.jpg           xícara sendo servida, ampliada para 3200px (hero, mergulho e fechamento)
  bean.webp         grão em macro, recortado (ato "Anatomia")
  b1/b2/b3/b5.webp  grãos individuais recortados (flutuando, caindo, release)
  macro.jpg         grãos escuros em macro (fundo do "Como funciona")
assets-src/         fotos originais, antes de recortar ou ampliar
tools/
  recortar_graos.py remove o fundo e separa cada grão (rembg + OpenCV)
  upscale_esrgan.py amplia 4x com Real-ESRGAN rodando em onnxruntime (sem PyTorch)
CLAUDE.md           contexto completo do projeto: decisões, design, roteiro dos atos
```

## Os atos da página

| # | Ato | O que acontece |
|---|-----|----------------|
| 0 | Boot | Tela de terminal conta de 0 a 100% conforme as imagens carregam |
| 1 | A xícara | Hero com a xícara sendo servida, vapor animado, grãos flutuando e um editor digitando `caffio.brew()` |
| 2 | O mergulho | O scroll dá zoom até a superfície do café ocupar a tela; o manifesto acende palavra por palavra |
| 3 | Anatomia do grão | O grão gira e linhas verde-limão desenham quatro anotações técnicas |
| 4 | Como funciona | Quatro "comandos" num trilho horizontal fixado, com grãos caindo |
| 5 | Release do mês | O café do mês como patch notes; a página muda para tema claro |
| 6 | Planos | Lite / Pro / Max com alternância mensal/anual |
| 7 | Fechamento | "Caffeine as a Service." gigante sobre a xícara |

## Stack

- HTML, CSS e JavaScript puros
- [Lenis](https://github.com/darkroomengineering/lenis) 1.1.13 via CDN para o scroll suave (opcional: sem ele a página funciona com o scroll nativo)
- Fontes Geist e Geist Mono, do Google Fonts

## Status

Protótipo. Preços (R$ 49 / 89 / 159), o lote do mês e a ficha do grão são **conteúdo de exemplo** e estão marcados assim na página. O botão de assinar não tem checkout conectado.
