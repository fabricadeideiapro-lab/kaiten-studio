> Junto com este: _personagens.md

# `conversa3d` — Conversa 3D (dois personagens no píer) — modelo: `exemplos\animado-conversa3d`
- Para dicas em forma de diálogo, pergunta e resposta, historinha de conselho. Só cenas `conversa`; A = quem ensina (boneco de
  gorro), B = quem pergunta (bichinho amarelo). `falas` = ["a: …", "b: …"], 1–2 falas por cena, frases de conversa de verdade.
- Troque o `plano` a cada cena: geral (abre) → a → b → mesa/ombro → … → `longe` com `movimento: "afastar"` (fecha). Fala longa = close
  em quem fala. Sem narração as falas aparecem palavra por palavra com a cor de quem fala; com narração use `quem` em cada cena.
  `"ritmo": 0.78` no edicao.json deixa a conversa mais natural. Transição `corte`.
### Detalhes técnicos
- **`conversa3d`** (Conversa 3D): cena `conversa` = píer no lago ao pôr do sol, personagem A (gorro, vara de pesca, cor `acento2`) e
  B (bichinho redondo, cor `acento`), câmera trocando de plano, fade para preto no fim. Paleta `lago`, Inter, transição `corte`,
  música `suave`, legenda simples (y 1330). Modelo: `exemplos\animado-conversa3d`.
