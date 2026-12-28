> Junto com este: _personagens.md

# `explicador` — Explicador "de YouTuber" — modelo: `exemplos\animado-explicador`
- Para dicas, tutoriais falados, "o jeito certo de…". Só cenas `explica`; sem legenda (o texto da cena É a fala: com narração, escreva
  no `txt` as mesmas palavras ditas, que elas entram no tempo da voz).
- Misture os 4 pesos na mesma frase: normal = fina · `*x*` = negrito com sombra 3D · `{X}` = maior (linha só com `{X}` = GIGANTE) ·
  `~x~` = itálico coral. Cada cena com UM apoio: `celular` (com `numero` que conta), `janela` de site (com `marcar`), `itens` (até 4
  fichas), `contador`, `copias`, `imagem`. `nota` = letrinha mono embaixo ("exemplo · conta fictícia").
- Divida em capítulos: `"capitulos": ["ANTES", "NA HORA", "DEPOIS"]` no edicao.json + `capitulo` (nº) nas cenas. Transição `desfoque`,
  com `chicote` só nas viradas. Fecha com `carimbo` ("SALVA ESSE").
### Detalhes técnicos
- **`explicador`** (Explicador): cena `explica` = fundo azul de planta com grade, frase palavra por palavra no tempo da fala com 4
  pesos de letra, janela de site / celular / fichas / contador / cópias, cursor clicando, carimbo, capítulos no topo. Sem legenda
  (`legenda: false`). Paletas `explicador` e `explicador-claro` (`paletaAlt`), Inter 900 + Inter 300, transição `desfoque`, música
  `suave`. Modelo: `exemplos\animado-explicador`.
