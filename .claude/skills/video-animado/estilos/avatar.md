> Junto com este: _personagens.md

# `avatar` — História com avatares (bonecos de blocos 3D) — modelo: `exemplos\animado-avatar`
- Para "storytime" em 1ª pessoa ("eu era…", "até que um dia…"). Só cenas `avatar`, **um plano por frase** (1,5–3 s), a câmera
  sempre se aproximando. O herói (`visual: "heroi"`) aparece em quase todas; outros: amiga, amigo, rival, professor, aluno.
- A emoção conduz: `expressao`/`expressoes` (triste → susto → feliz…), `pose`, `reacao` ("!", "?", coração), `coracoes`, `figurantes`
  em sala/pátio. Use os pontos fixos de cada cenário (carteira, cadeira do computador, mesa do pátio) — estão nos campos da cena `avatar`.
- Viradas da história com `transicao: "flash"`; `placa` para saltos no tempo ("1 ANO DEPOIS"). Sem narração: UMA palavra por vez
  no meio da tela, `*palavra*` em vermelho. Última cena = pergunta para comentar.
### Detalhes técnicos
- **`avatar`** (História com avatares): cena `avatar` = bonecos de blocos 3D em 4 cenários (sala, quarto, pátio, corredor), 6 visuais
  prontos ou montados por partes, 14 poses e 9 expressões, figurantes e reações. Uma palavra por vez no meio (legenda `porVez: 1`,
  Nunito 900, y 960). Paleta `avatar`, transição `corte` (+ `flash` nas viradas), música `alegre`. Modelo: `exemplos\animado-avatar`.
