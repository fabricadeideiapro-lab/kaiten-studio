# `jornada` — Jornada por dentro — modelo: `exemplos\animado-jornada`
- Para "o que acontece quando…", processos e percursos: `titulo` com a pergunta → 1 cena `percurso` com 3 a 6 `paradas` → `final`.
- `mapa: "corpo"` = tubo digestivo (`ponto` úteis: 0 boca, 2 esôfago, 5 estômago, 12 intestino delgado, 19 intestino grosso);
  outros assuntos: `trilha`, `espiral`, `reto` ou `pontos` próprios ([[x,y]...] de 0 a 1 na folha). Cada parada com `sub` curto
  (1 frase, até ~45 letras) = o fato daquela etapa. ~2,4 s por parada. Confira os fatos.
### Detalhes técnicos
- **`quiz`, `prefere`, `jornada`** (formatos em alta; o Claude buscou Shorts populares no YouTube e aprendeu só a gramática, de terceiros):
  cenas novas no `cenas-motion.js` — `adivinha` (pergunta + imagem + anel de contagem laranja + resposta em faixa amarela; fundo `quiz`
  com cor viva por cena), `escolha` (metades azul/rosa com raios girando, palavra "bolha", cartões, selo OU, relógio com barra; a cena
  desenha o próprio fundo para a transição `cubo` girar a tela inteira) e `percurso` (folha plástica sobre papel colorido, tubo
  desenhado, bolinha brilhante parando em cada etapa; mapas corpo/trilha/espiral/reto). Transição nova **`cubo`** (animado.html,
  `desenharCena`). Os tempos das animações e dos sons estão nos dois lados (`tempoQuiz`/`tempoPF`/`paradasJ` ↔ sons do `animado.mjs`).
  Paletas `quiz`, `prefere`, `jornada`; fontes Lilita One, Titan One + Fredoka, Baloo 2 + Nunito (já estavam na biblioteca).
  Modelos: `exemplos\animado-quiz`, `exemplos\animado-prefere`, `exemplos\animado-jornada`.
