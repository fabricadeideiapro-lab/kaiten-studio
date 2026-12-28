# `quiz` — Quiz relâmpago — modelo: `exemplos\animado-quiz`
- Gancho na 1ª cena (`titulo` curto: "ADIVINHE O|*PAÍS*", "SÓ 1% ACERTA") → 3 a 5 `adivinha` → `final` pedindo o placar nos
  comentários ("QUANTAS VOCÊ|*ACERTOU?*"). Cada pergunta troca de cor sozinha; `numero` "PERGUNTA 1/5" sempre.
- Imagem = emoji grande, ícone ou foto/PNG do usuário. Pergunta em até 2 linhas, *palavra-chave* amarela (o ponto de interrogação
  fica DENTRO do `*...*`, senão sai separado). `contagem` 3–5 s (padrão 5; vídeo curto = 4). `opcoes` + `certa`: no máximo 3.
  Confira cada resposta (fato).
- Sons já vêm sozinhos (tique, bipe nos 3 últimos, ding na resposta). Transição zoom; música alegre.
### Detalhes técnicos
- **`quiz`, `prefere`, `jornada`** (formatos em alta; o Claude buscou Shorts populares no YouTube e aprendeu só a gramática, de terceiros):
  cenas novas no `cenas-motion.js` — `adivinha` (pergunta + imagem + anel de contagem laranja + resposta em faixa amarela; fundo `quiz`
  com cor viva por cena), `escolha` (metades azul/rosa com raios girando, palavra "bolha", cartões, selo OU, relógio com barra; a cena
  desenha o próprio fundo para a transição `cubo` girar a tela inteira) e `percurso` (folha plástica sobre papel colorido, tubo
  desenhado, bolinha brilhante parando em cada etapa; mapas corpo/trilha/espiral/reto). Transição nova **`cubo`** (animado.html,
  `desenharCena`). Os tempos das animações e dos sons estão nos dois lados (`tempoQuiz`/`tempoPF`/`paradasJ` ↔ sons do `animado.mjs`).
  Paletas `quiz`, `prefere`, `jornada`; fontes Lilita One, Titan One + Fredoka, Baloo 2 + Nunito (já estavam na biblioteca).
  Modelos: `exemplos\animado-quiz`, `exemplos\animado-prefere`, `exemplos\animado-jornada`.
