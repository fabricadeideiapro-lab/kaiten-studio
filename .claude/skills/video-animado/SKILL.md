---
name: video-animado
description: Cria um vídeo animado do ZERO no Kaiten Studio (tipo "animado") — e cria CENAS NOVAS na biblioteca do usuário (cenas\, 2D ou 3D) quando o roteiro pede algo que nenhuma cena faz (ex.: um sistema solar em 3D), reaproveitadas nos próximos vídeos — explicativo/motion graphics a partir só do roteiro, sem vídeo gravado, em 26 estilos de edição (Explicativo, Cinético, Pixel Pop, Notícia, Caderno, Neon, Tipografia 3D, Showreel, Promo de app, Historinha, Anúncio 3D, Marketing 3D, Conversa 3D, História com avatares, Quiz, Qual você prefere, Jornada, Explicador, Saga 3D, Cubinhos, Mundo Aberto, Bichos, Brasa, Colagem, Vidro, Dossiê; a versão grátis tem só o Explicativo, os outros vêm no Kit Premium) e 26 transições (inclui chicote/whip pan, cubo, voo, rebobinar, tinta, papel rasgado, luz, fatias, virar, diagonal, tremor); cenas de motion design: texto 3D, túnel de anéis, letras recortadas, chuva de formas 3D, partículas formando texto/logo, bolhas iridescentes, campo de pontos, painel de números, roleta de palavras, barra de busca com cursor, mural de imagens; e as clássicas: cenas de título, frase, lista, número que conta, cards, comparação, passo a passo, gráfico, tabela, imagem do usuário, alerta, pergunta, texto cinético, terminal/chat, ELEMENTOS 3D (three.js: moeda, celular, gráfico 3D, diamante, globo, formas, modelo .glb, fundo 3D) e final. Narração e materiais (cards, ícones, imagens) são opcionais. Use quando o pedido.json tiver tipo/formato "animado" ou pedirem um vídeo "do zero", "explicativo", "animado", "sem material".
---

# Vídeo animado (feito do zero)

> **Kit Premium:** os estilos (menos o Explicativo/`padrao`), as transições (menos `corte`), as paletas extras, as músicas e as cenas de motion design e 3D
> citados aqui vêm do Kit Premium (pasta `premium\`). Sem ela, confira o que existe (`node motor\visuais.mjs`, `node motor\premium.mjs`) e use só isso;
> com ela, leia também `premium\docs\kit.md` (curto; as dicas de cada estilo saem no comando abaixo).

> **Antes de escrever as cenas, rode o guia do estilo do pedido:** `node motor\guia.mjs --estilo <id>` (regras do estilo, o que ele já traz, o modelo e os
> campos das cenas dele) e `--cena a,b,c` para os campos das outras cenas que for usar. Dúvida de volume, tempo, legenda ou como fechar o vídeo:
> `.claude\docs\motor.md`. **Para montar um vídeo, não leia o código do motor nem os guias dos outros estilos** (para criar
> ou ajustar estilo ou cena, pode: leia os trechos de que precisar). O `referencia.md` desta pasta é só para criar cena ou estilo e
> mexer no motor (uma parte dele: `node motor\guia.mjs --secao "NOME"`).

Motor: `motor\animado.mjs` + `motor\animado.html` (desenho) + `motor\visuais.mjs` (paletas e ícones: `node motor\visuais.mjs`). Modelo completo: **`exemplos\animado\edicao.json`** (usa todos os tipos de cena).
O trabalho do Claude é **transformar o roteiro em cenas** no `edicao.json` — o motor desenha, anima, põe sons e música.

> **Marca** (`pedido.marca`): copie `"marca": "<id>"` para o edicao.json. Logo, vinhetas e (animado/carrossel) cores, fontes e @ saem sozinhos
> (motormarca.mjs). Use as `hashtags` do pedido na legenda do post. O que o pedido trouxer explícito (cores, fonte, chamada) vence a marca.

## Várias vozes (história com mais de um personagem)
Cada personagem tem o próprio áudio (`pedido.personagens.lista`) e o roteiro diz quem fala (`MARIA: Você ouviu isso?`).
`node motor\personagens.mjs --pasta video-X` reconhece cada áudio, corta fala por fala, monta tudo na ordem do roteiro com as vozes no mesmo
volume (`narracao_montada.wav`) e grava `palavras.json` (texto certo do roteiro + quem fala) e `falas.json`. Pelo "Editar agora" o app já fez isso.
1. No edicao.json: `"narracao": "narracao_montada.wav"` (áudio único com todos: o nome que ele imprime) + a `legenda` do pedido.
   Nunca `transcrever.mjs` (perderia quem fala). `--falas` lista as falas com número e tempo.
2. Cada cena: **`"naFala": 7`** (entra junto com a fala 7) no lugar do `t`. Troque de cena quando muda quem fala ou o que acontece.
3. **Mostre quem está falando**: `avatar` com `"voz": "maria"` em cada personagem (a boca mexe só na fala dele) e a câmera nele
   (`"foco": 1`); `conversa` com `"vozA": "maria", "vozB": "joao"`; sem o kit, `apresentador.poses` com uma imagem por personagem +
   `"pose": "maria"` na cena. O mesmo personagem com o mesmo visual do começo ao fim.
4. A legenda já sai na cor de cada um. `legenda.nomes: true` = nome em cima · `legenda.cores: { "maria": "#FF5C8A" }` · `legenda.personagens: false` = uma cor só.
5. Ajustes: `"pausaFalas": 0.4` (entre falas), `"pausas": { "7": 1.5 }` (silêncio antes da fala 7), `"volume": 0.8` num personagem → rode de novo (rápido:
   os áudios já reconhecidos ficam guardados). Roteiro que não diz quem fala (código 3 ou 4): escreva `dialogo.txt` ("NOME: fala", na ordem) e rode.
6. Última mensagem: falas sem áudio, falas marcadas CONFERIR e os avisos que ele imprimiu.

## Passo a passo
1. Leia `pedido.json` e `roteiro.txt`: `fala` (narracao | nenhuma), `personagens` (história com várias vozes: ver "Várias vozes"), `visual`, `duracao` (auto | 30 | 60 | 90 | 180 s),
   `chamadaFinal`, `musica`, `orientacao`, `legenda`, `materiais` (imagens em `materiais\`). **Olhe cada material**
   (Read na imagem) para saber o que é e onde encaixa.
2. Escreva o roteiro das cenas (ver "Critério"). Se o roteiro for só um assunto, escreva você o conteúdo.
3. Monte o `edicao.json`: `tipo: "animado"`, **`estilo`** (do pedido — ver "Estilo x roteiro" logo abaixo e "Estilos de edição"), **`transicao`** (do pedido, se não for null),
   `orientacao`, `visual` (só se vier no pedido), `selo` (assunto curto em MAIÚSCULAS), `progresso: true` (só no padrao),
   `musica` (a do pedido; `null` = `false`), `apresentador` (se o pedido tiver poses em `apresentador`), `cenas`.
4. **Com narração**: `narracao` (prefira `voz_aprimorada.wav` se existir), `node motor\transcrever.mjs --pasta video-X`,
   `node motor\conferir.mjs --pasta video-X --palavras` (skill **escutar-fala**: corrigir em `correcoes`). Depois dê a
   cada cena um `t` = início da frase que fala dela (tempo do `palavras.json` + `narracaoInicio` 0,25, entrando ~0,15 s antes)
   e, nas listas, `ts` com o tempo em que cada item é falado. Copie o bloco `legenda` do pedido.
   **Várias vozes** (`pedido.personagens`): NÃO rode o transcrever; siga "Várias vozes" acima.
   **Sem narração**: não use `t`; o motor calcula pelo tempo de leitura. Para bater a `duracao` pedida, rode
   `node motor\animado.mjs --pasta video-X --tempos` e ajuste `ritmo` (0,8–1,3) ou `dur` de algumas cenas.
5. `node motor\animado.mjs --pasta video-X --previa` → `trabalho\previa-*.jpg` (1 quadro por cena, segundos).
   **Olhe as folhas**: texto cortado/pequeno demais, cena lotada, cor sem contraste, ícone faltando. `--t 12.5` = um quadro grande.
6. **`node motor\finalizar.mjs --pasta video-X`** → gera o `video_editado.mp4` (~1 min de render por minuto de vídeo; retoma se parar), mede, tira as
   folhas de quadros e cria o atalho `.bat`. **Olhe todas as folhas que ele listar** (Read) com o checklist da skill **conferir-video**.
   **Render incremental**: refazer depois de um ajuste só desenha de novo os pedaços de 5 s cujas cenas mudaram (não apague
   `trabalho\render-animado` entre um ajuste e outro). `--estimar` diz quantos pedaços mudam e o tempo previsto, sem desenhar.
   Mudar a DURAÇÃO de uma cena empurra as seguintes (refaz dali em diante); com `progresso`/HUD com % muda tudo.
   **Imagens e vídeos de apoio** sem material do usuário: `node motor\midia.mjs` (banco de mídia livre, ver `.claude\docs\midia.md`).
   **Linhas `B-ROLL: vídeo|foto | busca em inglês | o que deve aparecer`** (o menu Roteiro escreve; pedido explícito, não é fala): para cada uma,
   busque no midia.mjs (`--tipo`, `--orientacao` do vídeo), baixe e use em cena `video` / `imagem` com `modo: "cheia"` no tempo da fala de cima.
   **Olhe antes de usar** (`folha.mjs --de "materiais/x.mp4"` ou Read na foto): não mostra o que a linha pede → outro resultado ou outra busca;
   não achou nada que combine → cena de texto/gráfico no lugar. Muitas linhas = uma busca por vez; avisou "muitas buscas seguidas" → espere 1 min e repita. Na última mensagem: o que não achou e os créditos do `creditos.txt` para a descrição.
7. Achou problema: ajuste o `edicao.json` e rode o `finalizar.mjs` de novo (só os pedaços mudados são refeitos).

## Estilo x roteiro (quem manda em quê) — REGRA PRINCIPAL
O usuário escolhe na tela um estilo de edição **ou** "Livre" (`pedido.estilo`). Em qualquer caso, **o que o roteiro pede
explicitamente é obrigatório**: o vídeo tem que ter cada cena, elemento e efeito que ele descreveu, no momento que ele disse.
1. **Com estilo escolhido** (`padrao`, `cinetico`, `pixel`, `noticia`, `caderno`, `neon`, `tipografia3d`, `showreel`, `app` ou
   um importado): o estilo é a **base** do vídeo inteiro (fundo, fontes, paleta, transição padrão, música, ritmo e as cenas típicas
   dele, ver a seção do estilo). Mas **tudo o que o roteiro pedir a mais também entra**, mesmo que não seja típico do estilo:
   "cena 3D com moeda" → cena `3d`; "um giro" → `"transicao": "giro"` na troca certa; "cards" → `cards`; "janela digitando" →
   `terminal`; "texto palavra por palavra" → `cinetico`; "partículas formando a logo" → `particulas` etc. (as cenas valem em
   qualquer estilo). Pedido do roteiro **vence** a regra do estilo (ex.: o estilo é sem 3D, mas ele pediu um 3D = faça o 3D);
   só o que ele não detalhou segue o estilo. Mantenha a cara do estilo nos pedidos extras (cores da paleta, mesmas fontes).
   Exceção: `pedido.tresD: "nenhum"` vale para o 3D que VOCÊ decidiria; 3D pedido no roteiro entra mesmo assim.
2. **`"estilo": "livre"`** (sem estilo fixo): o usuário é o **DIRETOR** e o roteiro (mais os `pedido.momentos` que ele marcou na tela,
   `[{ de, ate, texto }]`) é a planta. Execute **exatamente**: cada momento vira cena(s) na ordem e no tempo pedidos; não troque um pedido
   por uma ideia "melhor", não junte nem pule momentos, não ponha cenas suas no meio que mudem o que ele pediu. Antes do render final,
   escreva `trabalho\livre-checklist.md` (uma linha por momento: tempo no vídeo + [feito] / [feito diferente: por quê] / [não deu: por quê],
   conferido na folha) e resuma essa lista na última mensagem. Siga momento a momento: tempos (`[0:03–0:08]`),
   tipo de cena, 3D, transição de cada troca, cores, textos, tudo como ele escreveu. Monte o `edicao.json` com
   `"estilo": "padrao"` como base técnica (paleta = `pedido.visual`) — ou, se o roteiro descrever claramente a cara de um
   estilo ("cara de telejornal", "neon gamer", "caderno"), use esse estilo como base. Onde o roteiro não disser nada, decida
   você pelo "Critério" abaixo, sem inventar coisa que contradiga o que ele pediu. `pedido.transicao` null = escolha por troca
   (o que ele pediu em cada troca; no resto, uma que combine).
3. **Tempos pedidos**: sem narração, use `dur` em cada cena para bater os tempos do roteiro (confira com `--tempos`);
   com narração, os tempos da fala mandam e o pedido "em tal segundo" vira "na frase que fala disso".
4. **Antes de entregar**, faça a lista dos pedidos do roteiro e confira um por um na prévia/folha (`folha.mjs --de final`).
   Pedido que **nenhuma cena faz** (nem do motor, nem do kit, nem as cenas do usuário) → **crie uma CENA DO USUÁRIO** (seção abaixo);
   só o que for pequeno demais para valer uma cena (um detalhe de cor, um efeito de meio segundo) vira "o mais parecido" + aviso.

## Perfil do canal (`pedido.perfilCanal`)
O vídeo é de um canal com padrão salvo (formato, visual, som, regras, modelo aprovado, arquivos fixos em `materiais\perfil\`): leia
`.claude\docs\perfis.md` e siga o bloco "PERFIL DO CANAL" do pedido. Ordem: CLAUDE.md > roteiro deste vídeo > regras do canal > modelo
aprovado > seu critério. Ajuste com "⭐ Guardar no perfil" = escrever a regra geral em `trabalho\regra-perfil.txt`.

## Estilo importado pronto (`estilos\<id>\`)
Pedido com um estilo que veio de um .zip (`node motor\estilos.mjs` lista): leia `estilos\<id>\GUIA.md` antes de escrever as cenas, parta do modelo dele
e use as cenas dele no vídeo todo. As regras dos outros estilos desta skill não valem para ele.

## CENAS DO USUÁRIO — quando o pedido pede algo que ainda não existe (REGRA)
O programa cresce com o usuário: o que ele pede e não existe vira uma cena nova na **biblioteca dele** (`cenas\<id>\`, menu **Cenas**),
que vale para todos os próximos vídeos. Funciona na versão grátis (2D e 3D com three.js) e com o Kit Premium.
1. **Antes de criar, procure**: `node motor\cenas.mjs` lista as cenas que ele já tem (id, nome, campos). Se uma serve (ou serve com um
   campo novo), use/ajuste essa. "Igual ao vídeo anterior": abra o `edicao.json` daquele projeto e reaproveite as cenas dele.
2. **Criar**: `node motor\cenas.mjs --nova <id> --nome "Nome claro" [--3d] --descricao "o que ela mostra"` → escreve `cena.json` e
   um `cena.js` de modelo que já funciona, com a API inteira comentada no topo (ver também referencia.md, "CENAS DO USUÁRIO").
   id curto, sem acento, que diga o que é (`sistema-solar`, `grafico-pizza-3d`, `contador-dinheiro`).
3. **Escreva o desenho** no `cena.js` e os **campos** no `cena.json` (`campos`: cada campo que a cena lê, com o que é; `exemplo`: uma
   cena de exemplo que o teste usa). Faça a cena **reutilizável**: o que muda de vídeo para vídeo vem de campos (`titulo`, `txt`,
   cores, quantidade, `camera`, `hora: "noite"`...), com padrão bom quando o campo falta. Cores da paleta do vídeo (`api.cor`), textos
   com `api.montar`/`api.escrever` (mesmo visual das outras cenas), dentro da área segura `api.A`.
4. **Teste antes de usar**: `node motor\cenas.mjs --testar <id>` (vídeo de teste em `cenas\<id>\teste\` + miniatura do menu) e
   `--testar <id> --horizontal` se o vídeo for deitado. Olhe os quadros (`folha.mjs --pasta cenas\<id>\teste --de final --cada 0.5`).
   Erro na página aparece como "[erro na página]": corrija e teste de novo.
5. **Use no vídeo**: `{ "tipo": "<id>", ...campos }` no `edicao.json`, como qualquer cena (dur, transição, carimbos e legenda valem igual).
6. **Ajuste pedido depois** ("deixe os planetas maiores"): mude o `cena.js` dela **sem quebrar os vídeos antigos** — comportamento novo
   entra por campo novo (com o padrão = como era), ou crie uma variação `<id>-2`. Rode o `--testar` de novo.
7. **Última mensagem**: diga que criou (ou mudou) a cena "Nome", que ela fica no menu **Cenas** e vale para os próximos vídeos.
- Regras do código: só `t` decide o quadro (nada de `Math.random()`/`Date.now()`: use `api.aleat(semente)`); 3D com `"usa3d": true`
  e o renderizador da api (`api.desenhar3d`); nada de internet (nem fonte, nem imagem, nem biblioteca de fora: só three.js e os arquivos
  da pasta da cena/do vídeo); nada de IA gerando imagem. Coisa grande (um "mundo") = monte no `preparar()` uma vez e só mexa no `desenhar()`.
- **Nunca copie** personagem, logo, textura, nome ou cenário de jogo/filme/marca que existe (ex.: "Minecraft" → um mundo de blocos
  **original**, com outras cores, sem Steve/Creeper, sem o nome do jogo na tela). Diga isso ao usuário na última mensagem.
- Não crie cena para o que já existe no motor (texto, lista, cards, número, gráfico, 3D simples de objeto…): cena nova é para o que falta.

## Tipos de cena (resumo — todos os campos: `node motor\guia.mjs --cena <tipo>`)
| tipo | para quê |
|---|---|
| `titulo` | abertura/gancho: `txt`, `selo`, `sub`, `icone` |
| `texto` | uma frase de impacto; `revelar: true` = palavra por palavra |
| `lista` | 2–5 itens com `marcador` check / x / numero / ponto / icone |
| `numero` | valor que conta (`prefixo` "R$ ", `sufixo` "%"; % até 100 ganha anel); `formato: "relogio"` = cronômetro 00:14:59 (`de`/`valor` em segundos, `contar` = duração) |
| `cards` | 2–4 cartões ícone + título + texto |
| `comparacao` | A x B em colunas, `vencedor` opcional |
| `passos` | passo a passo / linha do tempo (até 5) |
| `grafico` | barras horizontais que crescem (`destaque` = índice) |
| `tabela` | até ~6 linhas × 3 colunas (`destaque` = linha) |
| `imagem` | material do usuário: `arquivo: "materiais/x.png"`; PNG transparente → `moldura: false`; foto → `modo: "cheia"`; **print de tela como tutorial → `modo: "tela"`** com `camera` (zoom num ponto), `mouse` (anda e clica, com som) e `destaque` (retângulo verde; `rabisco: true` na cena ou no destaque = círculo de caneta vermelha desenhado à mão), tudo em fração do PRINT (ver topo do animado.mjs); `inclinar` (rad, ~0,025) = entra torto e endireita chegando perto |
| `video` | **vídeo de apoio do usuário em tela cheia** (`arquivo`, `de`, `velocidade`, `congelar` = quadro parado, `zoom`, `escurecer`, `logo`, `titulo` + `tTitulo` + `y`; **speed ramp**: `rampa` "entrada"/"saida"/"ambos" ou `[[t, vel]]`, `acelerar: [{ de, ate, vel }]` para trecho chato com selo "▶▶ 6x" — ver referencia.md); olhe o clipe com `folha.mjs --de "x.mp4" --cada 0.5` para escolher o trecho; legenda só nesses trechos = `"legenda": { "trechos": [[ini, fim]] }`; **`modo: "cartao"`** = o clipe inteiro (sem cortar, serve em pé num vídeo deitado) num cartão arredondado no meio, entrando torto com pulo e chegando perto (`tamanho` 0,74 da tela, `inclinar`, `y`, `dx`) — para b-roll curto (1,5–3 s) sobre o fundo da cena |
| `alerta` | atenção/dica/prazo (`cor` ouro; vermelho = perigo) |
| `pergunta` | quiz/engajamento com `opcoes` e `certa` |
| `final` | chamada dourada + confete + boom (sempre a última) |
| `cinetico` | tipografia em movimento palavra por palavra (`*X*` gigante); `digitar`, `lado`, `imagem` |
| `terminal` | janela digitando (`txt`, `barra`, `resposta`) ou `modo: "chat"` com botão e `notificacao` |
| `3d` | **elemento 3D** (three.js) girando/flutuando: `objeto` cubo, esfera, globo, moeda, diamante, anel, no, piramide, celular, cartao, grafico ou `materiais/x.glb` + `titulo`, `txt` (ver "Elementos 3D") |
| `adivinha` | quiz com contagem: `numero`, `pergunta`, `imagem`, `resposta` (faixa amarela), `opcoes` + `certa` (até 3), `contagem` (s) |
| `escolha` | "qual você prefere?": `a` / `b` = { `txt`, `imagem`, `pct` }, `tempo` (s do relógio) |
| `percurso` | bolinha viajando por um caminho: `mapa` corpo/trilha/espiral/reto (ou `pontos`), `paradas` [{ `txt`, `ponto` ou `em`, `sub` }] |
| `historia` | cenário chapado (`cenario`) + bonequinho de palito (`personagens` com `pose`, `x`, `ate`, `expressao`), `objetos`, `titulo`/`rotulo`, `falas` |
| `enquete` | fim da historinha: `titulo`, `opcoes` (2–3), `certa`, `sub` |
| `ilha` | **ilha 3D de brinquedo nas nuvens** (estilos `vendas`/`marketing`): `objetos`, `camera`, `rotulos` apontando, `titulo`/`acima`, `falas`, `chuva`, `fluxo`, `calendario` |
| `conversa` | **dois personagens 3D conversando** num píer (estilo `conversa3d`): `falas` ["a: …", "b: …"], `plano` (geral/a/b/ombro/mesa/agua/longe) |
| `avatar` | **bonecos de blocos 3D** em sala/quarto/pátio/corredor (estilo `avatar`): `personagens` (visual, pose, expressão), `plano`, `falas`, `reacao` |
| `explica` | **frase montada palavra por palavra** + apoio (janela de site, celular, fichas, contador, cópias, imagem) (estilo `explicador`) |
| qualquer cena | `carimbo` / etiqueta, `fundo`, `pose`, `fundo3d` |

**Fundos de canal "dark"** (estilos de fundo padrão; `"fundo"` na cena): `estrelas` (preto puro com pontinhos piscando),
`espiral` (raios preto/cinza girando), `xadrez` (quadriculado escuro), `branco` (tela clara de impacto: letra preta, verde mais
fechado — 1 frase curta, "NÃO FAÇA ISSO."). Gramática de canal de explicação sem rosto: preto + Anton (`fonteTitulo`) +
Poppins Black (`fonteTexto`), corte seco na maioria das trocas, `cinetico` com a própria fala sempre que a tela ia ficar
parada > 3 s, prints tortos com `rabisco`, legenda pequena minúscula com `tema: "caixa-*"`.

Textos: `|` quebra a linha · `*palavra*` = cor de destaque · `{palavra}` = caixa colorida. Ícones: nomes do
`visuais.mjs`, emoji ("💰") ou `materiais/arquivo.png`. Cores com significado: verde = bom/isento/sucesso,
vermelho = erro/perigo/multa, ouro = destaque/final.

## Critério (o que faz um explicativo prender)
- **Gancho em 1,5 s**: a 1ª cena é `titulo` com a promessa ("COMO FUNCIONA O|*IMPOSTO DE RENDA*") ou uma pergunta/dado que
  choca. Nada de introdução lenta.
- **Uma ideia por cena**, 2,5–6 s cada (com narração: o tempo da fala). Troque de tipo de cena a cada 1–2 cenas
  para o vídeo não ficar repetitivo (não faça 3 listas seguidas).
- **Números viram `numero` ou `grafico`**, comparações viram `comparacao`, processos viram `passos`, avisos viram `alerta`.
- Textos curtos: títulos até ~6 palavras, itens de lista até ~6 palavras. Destaque com `*...*` só 1–2 palavras por cena.
- Vídeo de 30 s ≈ 6–8 cenas · 60 s ≈ 10–14 · 90 s ≈ 14–18.
- Termine com `pergunta` (engajamento) e/ou `final` com a `chamadaFinal` do pedido.
- Use os materiais do usuário onde o roteiro mandar; sem indicação, coloque cada um na cena do assunto dele.
- Carimbos (textos que pulam do editar.mjs) quase nunca são necessários aqui — as cenas já são o destaque.

## Elementos 3D (cena `3d` e `fundo3d`) — modelo: `exemplos\animado-3d\edicao.json`
**`pedido.tresD`** (escolhido na tela): `nenhum` = sem cena 3d e sem fundo3d · `auto` = use se o assunto pedir (tabela abaixo)
· `destaques` = 1–3 cenas 3d + `"fundo3d": "particulas"` · `muito` = 3D em ~metade das cenas + fundo3d (pedido antigo sem o campo = `auto`).
O 3D é o **"uau"** do vídeo: use em 1–3 cenas de destaque (gancho, número principal, produto, final), não em todas.
Prefira-o quando o assunto pede um objeto concreto:
| assunto | objeto |
|---|---|
| dinheiro, preço, lucro, economia | `moeda` (`"simbolo": "R$"`) + `"fundo3d": "moedas"` no momento do ganho |
| app, rede social, post, site | `celular` com `"imagem": "materiais/print.png"` (print do usuário) ou `"tela": "TEXTO"` |
| crescimento, resultado, vendas | `grafico` 3D (3–6 barras, `destaque` = a melhor, `prefixo`/`sufixo`) |
| premium, valor, exclusivo | `diamante` |
| mundo, alcance, internacional | `globo` |
| logo, produto, capa | `cartao` ou `cubo` com `"imagem": "materiais/logo.png"`; modelo próprio = `"objeto": "materiais/x.glb"` |
| ideia abstrata, conexão, tecnologia | `no`, `anel`, `esfera`, `piramide` (com `"movimento": "orbita"` fica cinematográfico) |
- `material`: `brilhante` (padrão), `metal`, `fosco`, `vidro`, `arame`, `neon` (combina com o estilo neon).
  `movimento`: girar (padrão), flutuar (celular/cartão), balancar (gráfico), orbita (a câmera roda).
- Sempre com `titulo` curto (2–5 palavras, `*destaque*`) e, se precisar, um `txt` de 1 linha. Sem título → objeto maior.
- `"fundo3d"` no edicao.json (`"particulas"` é discreto e combina com tudo) dá profundidade ao vídeo inteiro; numa cena
  específica, troque (`"moedas"`, `"cubos"`, `"diamantes"`...) ou desligue (`false`). Não use fundo3d no estilo `caderno`.
- Olhe a prévia: o objeto precisa estar inteiro na área, sem cobrir o título; ajuste `tamanho` (0,7–1,3) ou `altura`.
- Render ~1 s por segundo de vídeo na placa de vídeo (testado: 31 s de vídeo com 6 cenas 3D em ~25 s).

## Estilos de edição (`"estilo"` no edicao.json — vem do `pedido.json`)
Cada estilo segue só uma gramática de edição (ritmo, tipografia, fundo, transição);
nunca copiar logo, personagem, foto ou música de vídeos de referência. Modelos: `exemplos\animado-cinetico\` e `exemplos\animado-pixel\`.
O estilo já traz paleta, fontes, fundo, transição, música e legenda; não ponha `visual` (a não ser que o usuário peça).
A música do estilo pode ser trocada pelo clima do roteiro (8 músicas: tabela na skill **audio**), se o pedido não escolheu uma.

**As regras de cada estilo ficam em arquivos separados** (`estilos\<id>.md` nesta pasta + `premium\docs\estilos\<id>.md`): `node motor\guia.mjs --estilo <id>`
junta só o que vale para aquele. Escolhendo o estilo você mesmo (pedido livre ou sem estilo)? `node motor\visuais.mjs` tem uma linha sobre cada um; rode o
guia só do escolhido. Estilo criado para o usuário = arquivo novo `estilos\<id>.md` (nunca aqui no SKILL.md).

### Transições (`"transicao"` no edicao.json; em cada cena = a troca que ENTRA nela)
`corte` · `deslizar` · `subir` · `zoom` · `giro` · `desfoque` · `pixels` (mosaico) · `glitch` · `cortina` · `listras` ·
`circulo` · `flash` · `cubo` (gira como face de cubo) · `chicote` (whip pan) · `escurecer` (vira a página da história) ·
`nuvem` (atravessa nuvens) · `voo` (voa de lado por nuvens borradas) · `rebobinar` (volta como fita VHS: "agora, do jeito certo") ·
`tinta` (manchas com respingos) · `papel` (folha rasgada passando: caderno, história) · `luz` (vazamento de luz quente, de cinema) ·
`fatias` (faixas por lados alternados) · `virar` (vira como carta) · `diagonal` (painel inclinado) · `tremor` (tranco + flash: susto, impacto) ·
`misturar` (uma diferente a cada troca). Lista completa: `TRANSICOES` no `motor\visuais.mjs`. Sem `transicao` = a do estilo. O pedido traz a escolhida na
aba "Transições" (`pedido.transicao`; `null` = a do estilo) — copie para o `edicao.json`. Dica: use a do pedido em todas as
trocas e só quebre a regra em 1–2 momentos fortes (`flash` num alerta, `glitch` numa virada).

### Cenas de motion design e 3D (Kit Premium; servem em qualquer estilo, para um momento forte)
`texto3d` · `aneis` · `formas` · `particulas` · `bolhas` · `campo` · `recorte` · `painel` · `roleta` · `busca` · `mural` · `caixa` · `anuncio` · `balao` · `historia` ·
`enquete` · `adivinha` · `escolha` · `percurso` · `explica` · `ilha` · `conversa` · `avatar`. Para que serve e campos: `node motor\guia.mjs --cena <tipo>`.

### `padrao` — Explicativo
O que está descrito acima (cards, listas, gráficos); usa `visual` (paleta) do pedido.

## Fatos e números (importante)
Valores de impostos, leis, prazos, preços e estatísticas mudam. Use os números que o usuário escreveu. Se precisar
completar com o que você sabe, **liste esses dados na última mensagem como "confira antes de postar"** (com o ano a que
se referem). Nunca invente fonte ou dado preciso.

## Proibido
Gerar voz por conta própria (a voz é gravada pelo usuário ou feita por ele no menu Gerar voz; só gerar se ele pedir), imagens/vídeos gerados por IA, baixar imagens da internet por fora do
banco de mídia livre (só `node motor\midia.mjs`: Pexels, Pixabay, Openverse, Wikimedia, NASA, Internet Archive — com o crédito no `materiais\creditos.txt`
e avisando o usuário na última mensagem do que entrou e de que licença CC BY pede o crédito na descrição).
Imagem enviada pelo usuário com marca/logo de terceiros → avisar sobre direitos.
