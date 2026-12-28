# `prefere` — Qual você prefere? — modelo: `exemplos\animado-prefere`
- Só cenas `escolha` (3 a 6 rodadas) + `final` ("E VOCÊ?|*COMENTA AÍ!*"). Sem título: o gancho é a 1ª rodada (ponha a mais
  polêmica primeiro). `txt` curto (1 palavra, até ~10 letras), `imagem` = emoji/ícone/foto. `tempo` 3–4 s.
- `pct` (porcentagem) só se o usuário der números reais (enquete dele); não invente estatística. Transição `cubo` entre rodadas.
### Detalhes técnicos
- **`quiz`, `prefere`, `jornada`** (formatos em alta; o Claude buscou Shorts populares no YouTube e aprendeu só a gramática, de terceiros):
  cenas novas no `cenas-motion.js` — `adivinha` (pergunta + imagem + anel de contagem laranja + resposta em faixa amarela; fundo `quiz`
  com cor viva por cena), `escolha` (metades azul/rosa com raios girando, palavra "bolha", cartões, selo OU, relógio com barra; a cena
  desenha o próprio fundo para a transição `cubo` girar a tela inteira) e `percurso` (folha plástica sobre papel colorido, tubo
  desenhado, bolinha brilhante parando em cada etapa; mapas corpo/trilha/espiral/reto). Transição nova **`cubo`** (animado.html,
  `desenharCena`). Os tempos das animações e dos sons estão nos dois lados (`tempoQuiz`/`tempoPF`/`paradasJ` ↔ sons do `animado.mjs`).
  Paletas `quiz`, `prefere`, `jornada`; fontes Lilita One, Titan One + Fredoka, Baloo 2 + Nunito (já estavam na biblioteca).
  Modelos: `exemplos\animado-quiz`, `exemplos\animado-prefere`, `exemplos\animado-jornada`.
