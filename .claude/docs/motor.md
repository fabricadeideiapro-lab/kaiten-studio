# Motor — resumo (ler isto em vez do código)

Para **montar um vídeo**, o que está aqui, na skill do tipo e no `node motor\guia.mjs` basta: não abra `animado.mjs`, `animado.html`, `editar.mjs`,
`cortes.mjs` nem os arquivos de `premium\motor\` (são mais de 1,5 MB de código). Abra o código só para criar cena/estilo, mudar o motor a pedido do
usuário, ou quando um aviso do motor não se explicar por aqui; mesmo assim, procure a palavra (Grep) e leia só o trecho.

## Achar um campo, uma cena ou um estilo
| Quero saber | Comando |
|---|---|
| regras, modelo e cenas de um estilo | `node motor\guia.mjs --estilo <id>` |
| campos de uma ou mais cenas | `node motor\guia.mjs --cena lista,numero,3d` |
| campos gerais do edicao.json (animado) | `node motor\guia.mjs --campos` |
| campos de outro script | `node motor\guia.mjs --campos editar` (ou `cortes`, `tutorial`, `carrossel`, `enxugar`...) |
| estilos, paletas, transições, ícones · efeitos · sons do usuário · cenas do usuário | `node motor\visuais.mjs` · `efeitos.mjs` · `sons.mjs` · `cenas.mjs` |

Nome errado não trava calado: ícone, pose, objeto, som ou música que não existe vira **aviso com a lista do que existe**; tipo de cena
desconhecido dá erro com a lista. Por isso vale escrever e rodar a prévia em vez de procurar a lista no código.

## Fechar um vídeo: um comando só
`node motor\finalizar.mjs --pasta video-X` gera pelo `"tipo"` do edicao.json (animado, tutorial, cortes, carrossel; sem tipo = `editar.mjs`), mede
(`conferir.mjs`), tira as folhas (`folha.mjs`) e cria o atalho `.bat` (CRLF) se faltar. Mostra os avisos do render (sem as linhas de progresso), as medidas e os caminhos das folhas; a saída
inteira do render fica em `trabalho\finalizar.log`. **Olhar as folhas (Read) continua obrigatório.** Código de saída 1 = algo falhou.
- `--so 3,4` só esses cortes/slides · `--so-conferir` não gera · `--cada 0.5` folha mais fina (padrão 0,75 s; acima de 1min30, ~120 quadros no vídeo todo).
- Vídeo longo: a folha é espaçada; olhe de perto o que tiver dúvida com `folha.mjs --pasta video-X --de final --t 83.5`.
- Render interrompido (tempo do terminal, programa fechado): rode o mesmo comando de novo, ele continua de onde parou.
- Antes dele, na edição de um animado, use a prévia (`animado.mjs --previa`, segundos): achar o erro lá sai mais barato que refazer o render.

## Como o vídeo é feito
- **Animado**: `animado.mjs` calcula os tempos → desenha em pedaços de 5 s → `trabalho\base.mp4` → chama o `editar.mjs` com
  `trabalho\edicao-final.json` (legenda, carimbos, sons, música, volume). Por isso campos de legenda/áudio do editar.mjs valem no animado também.
- **Tutorial**: `tutorial.mjs` → `trabalho\tela.mp4` (gravações juntas) → janela, câmera e setas → `editar.mjs`.
- **Cortes**: `cortes.mjs` → cada item da lista vira um `edicao.json` em `trabalho\cortes\NN\` → `editar.mjs` → `cortes\NN-titulo.mp4`, `.srt`, `.txt`.
- **Render incremental** (animado): só os pedaços cujas cenas mudaram são desenhados de novo; mudar a duração de uma cena refaz dali em diante.

## Dúvidas comuns
**Volume e som**
- O áudio final é sempre -14 LUFS (pico -1,5 dB): fixo no motor, não muda por vídeo. Sem narração o animado liga sozinho o `compressor`.
- `musicaVolume: { "normal": x, "narrando": y }` (`narrando` = enquanto há fala). Sem o campo: animado com narração 0,3/0,1, sem narração 0,4/0,4;
  outros vídeos 0,32/0,11. Volume igual o tempo todo = os dois números iguais. A música some sozinha no último 1,5 s.
- `"musica": false` = sem música. Vídeo com narração e **sem** o campo `musica` ganha a música padrão: quem não quer precisa escrever `false`.
- `volumeEfeitos` (padrão 0,55) vale para todos os efeitos; `"vol"` num som avulso, só para ele.
- Os sons das cenas (entrada, itens, contagem, cliques, final) saem **sozinhos** nos tempos da animação: não repita em `sons`. Numa cena, `"som": false`
  tira o som de entrada e `"som": "<id>"` troca; `"efeitosSonoros": false` tira os automáticos do vídeo todo. Som avulso: `"sons": [{ "t": 3.2, "som": "ding", "vol": 0.6 }]`.

**Tempos**
- Cena sem `t`/`dur`: dura 1,2 s + 1 s a cada 3,4 palavras + 0,3 s por item (mínimo por tipo, máximo 11 s), × `ritmo`. `--tempos` mostra a conta.
- `narracaoInicio` (padrão 0,25 s) é somado aos tempos do `palavras.json`. `t` das cenas e dos carimbos = tempo no VÍDEO (já com a soma);
  tempos dentro de `correcoes` = os do `palavras.json` (sem a soma).
- `cinetico`, `texto3d` e `explica` alinham cada palavra com a fala sozinhos, se o texto da cena repetir as palavras ditas.
- Narração com pausas abertas ou trocada: transcreva o arquivo novo, ou aponte outro arquivo em `"palavras"`.
- O animado acaba no fim da última cena ou 0,8 s depois do fim do áudio da narração (o que vier por último), sem escurecer (só `enquete` e `conversa`
  escurecem). `"duracao": N` no edicao.json fixa o tamanho.

**Legenda e textos que pulam**
- Blocos: até 3 palavras / 18 letras em pé, 4 / 26 deitado; quebram em pontuação ou pausa de 0,35 s. Corrigir a pontuação em `correcoes` muda a quebra.
- `correcoes`: número da palavra (`conferir.mjs --palavras`) → `"texto"`, `""` (apaga) ou `{ "w", "t0", "t1" }`. A lista do comando já vem corrigida.
- `carimbos`: `{ t, ate, txt ("|" quebra), cor: verde|vermelho|branco|ouro, som, zoom, y, final }`. Sem `y`: 720 em pé, 330 deitado, 560 no tutorial. Linha
  comprida diminui sozinha. No animado prefira o `carimbo` da cena; o `t` dele também conta do começo do VÍDEO, não da cena (sem `t`: 55% da cena). O `final: true` fica até o fim, com zoom lento e flash.
- `transcrever.mjs` já tira `[Música]` e repetições em laço do Whisper; `enxugar.mjs` corta pausas e "ééé" (só somente vídeo).

**Imagem**
- Fundo: `fundo` numa cena (ou `fundoEstilo` no vídeo todo) troca o fundo do estilo; `fundo3d` põe objetos 3D atrás; `hud` é a moldura técnica dos
  estilos de motion design. Valores: `guia.mjs --campos`.
- Imagem do usuário por cima do vídeo gravado (somente vídeo, vídeo + narração, tutorial): `"imagens": [{ "arquivo", "t", "ate", "modo" }]`
  (`motor\imagens.mjs`; campos em `guia.mjs --campos editar`). No animado, use a cena `imagem`.
- Arquivo de imagem/vídeo: caminho a partir da pasta do vídeo (`materiais/x.png`), com barra normal.
- Vídeo anexado com fundo trocado: `trabalho/fundo.mp4` já vem pronto do app; `fundo.mjs` só se mudar o fundo ou o rosto.
- **Nunca leia** `trabalho\visual.json`, `quadros.json`, `amostras.json`, `transcricao-parcial.json` nem os `.ass`: são dados do motor (centenas de KB). O que
  interessa deles já sai em `cortes.mjs --texto`, `conferir.mjs` e `--tempos`.

## Mapa do código (só para mexer no motor)
| Preciso mexer em | Onde |
|---|---|
| padrão global (fonte, cores, posições) | topo do `motor\editar.mjs` ("PADRÃO"), só se valer para TODOS os vídeos |
| legenda, carimbos, zoom, mistura do áudio | `editar.mjs`, seções marcadas com `// -----` (legenda .ass, efeitos, música, zoom, gravar) |
| duração das cenas, sons automáticos, avisos, pedaços do render | `animado.mjs`: `durAuto`, "sons automáticos", `falhar`/`avisos`, `hashPedaco` |
| desenho das cenas básicas, transições, fundo | `animado.html`: `desenharCena`, `transicoes`, `fundo`, `cartao`, `escrever`, `icone` |
| motion design e 3D (Kit Premium) | `premium\motor\cenas-motion.js`, `tres.js`, `animado-premium.js` |
| cena nova de um usuário | `cenas\<id>\` (skill video-animado, "CENAS DO USUÁRIO"; `guia.mjs --secao "CENAS DO USUÁRIO"`), nunca o motor |

Cena ou campo novo no motor = documentar no comentário do topo do script, no formato que já está lá: é dele que o `guia.mjs` tira os campos.
