# `cinetico` — tipografia em movimento (fundo de cinema)
- **Cada cena = uma frase da fala** (1,5–3 s, 3–8 palavras) com `tipo: "cinetico"`. O texto se monta palavra por palavra
  no tempo da narração (o motor alinha sozinho pelo `palavras.json`; sem narração usa o ritmo de leitura).
- **Hierarquia**: palavras de ligação pequenas; **1 palavra-chave por frase GIGANTE e sozinha na linha**
  (`"txt": "todo mundo faz a|*MESMA*|pergunta"`). `*X*` = vermelho (erro, choque, ênfase), `{X}` = branco (afirmação forte).
  Bons alvos: negações e viradas ("NUNCA", "ERRADA", "NADA"), o "VOCÊ", nomes, números, a promessa.
- **Fundos** (campo `fundo`): `escuro` (padrão, bokeh) · `laranja` (energia/pergunta) · `vermelho` (erro/conflito) ·
  `espaco` (pausa dramática: "mas antes de eu te ensinar…", combine com `"digitar": true`). O motor alterna escuro/laranja sozinho.
- `"digitar": true` = máquina de escrever com cursor — para frases calmas/confidenciais ("Sabe o que você precisa?").
- Troca de cena com mosaico de quadradinhos (`pixels`, padrão); `"transicao": "glitch"` nas viradas.
- Intercale: `numero` (contador) para números, `cards` para "o que tem dentro", `imagem` do usuário ao lado do texto
  (`"imagem": "materiais/x.png"` numa cena cinetico), e feche com `terminal` `modo: "chat"` + `acima: "Comenta|*PALAVRA*"`
  + `notificacao` (o CTA "comenta X que eu te mando").
- Sem legenda (o texto da cena JÁ é a fala). Ritmo: corte a cada 1,5–3 s; nunca mais de ~10 palavras na tela.
### Detalhes técnicos
- `cinetico` — tipografia em movimento: cena `cinetico` por frase, palavras entram no tempo da fala (alinha com o
  `palavras.json`), `*palavra-chave*` gigante (Anton) com glitch, texto pequeno em Poppins Medium, fundo de cinema
  (escuro/laranja/vermelho/espaço, bokeh, grão), transição de mosaico de quadradinhos, CTA em caixa de chat. Sem legenda.
  Modelo: `exemplos\animado-cinetico`.
