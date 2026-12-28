> Junto com este: _personagens.md

# `historia` — Historinha (bonequinho de palito) — modelo: `exemplos\animado-historia`
- Para casos, mistérios e curiosidades contados como história. Só cenas `historia` + `enquete` no fim ("SORTE OU|SABEDORIA?").
- 1ª cena com `titulo` amarelo curto (2 linhas); depois `rotulo` de tempo/lugar ("À NOITE", "10 ANOS ATRÁS"). `cenario` muda quando
  a história muda de lugar (mar, fundo-mar, praia, por-do-sol, noite, campo, cidade, deserto, sala, escuro). Personagem anda com `x` → `ate`.
- `falas` = frases curtas em MAIÚSCULAS (2 por cena), só sem narração; com narração a legenda do estilo faz esse papel. Transição `escurecer`.
### Detalhes técnicos
- **`historia`** (Historinha; veio do "Clonar estilo" de um Short de história narrada, de terceiros — só a gramática): cenário vetorial
  chapado por cena (fundo `historia` no `cenas-motion.js`, campo `cenario`: mar|fundo-mar|praia|por-do-sol|noite|campo|cidade|deserto|
  sala|escuro; sem `cenario` repete o da cena anterior), **bonequinho de palito** desenhado por código (10 poses) + objetos simples,
  título amarelo com contorno grosso no topo, `rotulo` branco ("10 ANOS ATRÁS"), frases curtas embaixo (`falas`, só sem narração; com
  narração a legenda do estilo = Anton, tema simples, y 1420), cenas longas (5–12 s) e enquete "1 ou 2" no final. Cenas novas
  `historia` e `enquete` (campos: `guia.mjs --cena historia,enquete`). Transição nova **`escurecer`** (tela escurece e clareia; padrão do estilo).
  Paleta `historia`, fontes Anton + Oswald (já estavam na biblioteca), música `misterio`. Modelo: `exemplos\animado-historia`.
