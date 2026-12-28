# `pixel` — Pixel Pop (retrô/quadrinho)
- **Cada cena = 1 frase da fala (2–3 s)** com 3 camadas fixas: **título no topo** em 2 linhas curtas (2ª colorida):
  `"titulo": "VIROU|ESTÚDIO"`, `"LÁ NO|ALTO"`, `"OS|INGREDIENTES"` (2–4 palavras que resumem a frase, não repetem a legenda);
  **um objeto no meio** que ilustra a frase; **legenda pixel** da narração embaixo (automática com narração).
- Objetos que funcionam: `terminal` digitando ("você digita a ideia"), `numero` subindo (seguidores, estrelas, %),
  `lista` com `marcador: "check"` (ingredientes/checklist que vai marcando), `comparacao` com vencedor, `cards` 2x2,
  `passos`, `imagem` do usuário (`moldura: false` para PNG).
- **Carimbos** comemoram: `"carimbo": { "txt": "COMPLETO", "cor": "verde" }`; **etiquetas** chamam atenção:
  `{ "txt": "NOVO!", "tipo": "etiqueta", "cor": "ouro", "x": 0.8, "y": 0.15 }`. Use em 1 de cada 3 cenas, no máximo.
- Fundo alterna lavanda/azul sozinho (force com `"fundo": "azul"|"claro"`). `selo` global = etiqueta vermelha acima do título.
- **Apresentador** (se o usuário mandou poses em `materiais\apresentador\`):
  `"apresentador": { "poses": { "acenando": "materiais/apresentador/acenando.png", ... }, "padrao": "acenando" }` (nome
  da pose = nome do arquivo) e `"pose"` em cada cena combinando com a frase: acenando no começo/fim, apontando ao mostrar,
  comemorando nas vitórias, pensando nas perguntas. Sem poses = sem apresentador (não invente personagem).
- Final: `final` ("SEGUE PRA|MAIS DICAS!") ou `terminal` chat com "COMENTA X".
### Detalhes técnicos
- `pixel` — Pixel Pop: título fixo 2 linhas (Press Start 2P), cartões "brutalistas" (contorno grosso, sombra dura),
  fundo lavanda/azul alternando, legenda Pixelify Sans, carimbos/etiquetas, `terminal` digitando e **apresentador**
  (poses PNG do usuário em `materiais\apresentador\`, `"pose"` por cena). Modelo: `exemplos\animado-pixel`.
