### Estilos de MOTION DESIGN
(gramática de clipe com tipografia 3D, promo de perfil com celular 3D, demo de app e showreel; nada de vídeo de referência
é copiado). Regras comuns aos três: **corte a cada 1,5–3 s**, transição `chicote` (whip pan com
borrão) na maioria das trocas, **uma ideia por cena**, pouca palavra na tela, sempre algo se mexendo (câmera, objeto ou fundo).
Marcação nova de texto (vale em todos os estilos): `~palavra~` = **itálico serifado** (Instrument Serif) — o contraste
"grotesca pesada + itálico fino" é a assinatura desses vídeos ("MOVE. ~criativo~", "~Forma.~").
Cenas novas (valem em qualquer estilo; campos completos: `node motor\guia.mjs --cena <tipo>`):
| tipo | o que é |
|---|---|
| `texto3d` | palavras **extrudadas em 3D** entrando no tempo da fala (igual ao `cinetico`, alinha com o palavras.json); `camera`: voo (padrão) · orbita · frente; `*X*` = cor de destaque e maior, linha só com destaques = gigante |
| `aneis` | **túnel de anéis**: cada frase (`txt` separado por `\|`) vira um anel com o texto em volta e a câmera desce de anel em anel (3–5 frases curtas) |
| `recorte` | **letras de revista recortadas** (cada letra numa caixa, fonte e cor diferentes, tortas): `txt` de 1–3 palavras curtas — para emoção/choque ("SOU\|VULNERÁVEL") |
| `formas` | **chuva de formas 3D** (esferas, rosquinhas listradas, cones, cubos, estrelas) quicando num chão quadriculado; `titulo` opcional — ótimo como penúltima cena/"explosão" |
| `particulas` | nuvem de pontos que **forma um texto ou a LOGO** (`txt` ou `imagem: "materiais/logo.png"`, JPG com fundo liso também serve); `explodir: true` = se desfaz no fim |
| `bolhas` | bolhas/pílulas **perolizadas iridescentes** passando na frente de uma palavra gigante (`txt` de 1 palavra: "PROFUNDO", "LEVEZA") |
| `campo` | **campo de pontos/quadrados coloridos** girando em onda + frase (`txt`, `sub` em mono, `forma`: quadrados · pontos · pilulas) |
| `painel` | **cards de dashboard** animando: `itens` com `tipo` contador · linha (número + gráfico que se desenha) · anel (%) · barras · chave (interruptor liga) · frase (itálico + keyframes); `rotulo`, `de`, `valor`, `prefixo`, `sufixo` |
| `roleta` | **palavras girando** como caça-níquel até parar numa **caixa de seleção** de editor: `itens` (5–7 verbos), `escolhida`, `antes`, `depois` ("~a ideia.~") |
| `busca` | **barra de busca de vidro**: o cursor clica, o `txt` é digitado, clica na lupa; `barra` (texto de exemplo), `icone`, `imagem` (fundo), `resultado` (pílula) |
| `mural` | **mural de imagens** (`imagens` de materiais, 4–8) rolando em colunas; uma cresce, aparece "Salvar" e o cursor clica → "Salvo" (`destaque`, `rotulo`, `rotuloFeito`) |
| `3d` celular | agora aceita `posts: [imagens]` (saem da tela e flutuam em volta) e `mergulho: true` (a câmera entra na tela no fim) |
