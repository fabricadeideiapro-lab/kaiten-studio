// =====================================================================================
// Kaiten Studio — GERADOR DE ROTEIROS (menu "Roteiro")
// O usuário dá a ideia, o Claude Code dele devolve o texto do roteiro para copiar e colar.
// O roteiro NÃO é guardado (só os PERFIS de canal, em perfis.mjs): roda numa pasta temporária, sem ferramentas (--tools ""), sem salvar a sessão
// (--no-session-persistence) e o texto só volta para a tela.
// =====================================================================================
import os from 'node:os';
import { resolver, adaptador, rodarIA, pararIA, traduzirErroIA } from './ias.mjs';
import { lerPerfil, blocoDoPerfil } from './perfis.mjs';
import { lerJsonKit } from '../motor/premium.mjs';

// banco de ganchos e chamadas finais do Kit Premium (premium\\ganchos.json): entra no prompt como inspiração
function blocoGanchos() {
  const g = lerJsonKit('ganchos.json');
  if (!g?.ganchos?.length) return '';
  return ['BANCO DE GANCHOS QUE FUNCIONAM (inspiração: adapte ao assunto, não copie igual; ___ = complete):',
    ...g.ganchos.map((x) => `- [${x.cat}] ${x.txt}`), 'CHAMADAS FINAIS QUE FUNCIONAM:', ...(g.chamadas || []).map((x) => `- [${x.cat}] ${x.txt}`)].join('\n');
}

const TIPOS = {
  fala: 'vídeo curto em que a própria pessoa fala para a câmera',
  narracao: 'narração em off (a pessoa grava só a voz) por cima de imagens/vídeos',
  animado: 'vídeo animado/explicativo feito do zero (motion graphics, textos e ícones na tela)',
  tutorial: 'tutorial com gravação de tela, passo a passo',
};
const TONS = {
  informativo: 'informativo e direto', engracado: 'engraçado e leve', polemico: 'polêmico, que gera comentário',
  inspirador: 'inspirador/motivacional', vendas: 'de vendas (persuasivo, com oferta e chamada para comprar)', curiosidade: 'de curiosidade/mistério',
};
const DURACOES = { 15: '15 segundos (~40 palavras)', 30: '30 segundos (~80 palavras)', 60: '1 minuto (~150 palavras)', 90: '1 minuto e meio (~220 palavras)', 180: '3 minutos (~450 palavras)', 600: '8 a 10 minutos (vídeo longo do YouTube)' };

// BANCO DE MÍDIA no roteiro (só narração e animado): linhas "B-ROLL:" que o Editar agora busca com o motor\midia.mjs (skill video-animado).
// A linha tem que COMEÇAR com "B-ROLL:": é assim que o Gerar voz, o Gravar narração e as várias vozes sabem que ela não é falada.
const BROLL = {
  apoio: 'de 1 a 2 linhas "B-ROLL:" só nos blocos em que uma imagem real ajuda (lugar, pessoa trabalhando, objeto, natureza, fato); os outros blocos ficam com texto, ícone ou gráfico em "Na tela:"',
  documentario: 'estilo DOCUMENTÁRIO: imagens reais do começo ao fim. Todo bloco tem linhas "B-ROLL:", uma para cada 4 a 6 segundos de fala; "Na tela:" só quando precisar de nome, data, lugar ou número, bem curto',
};
export const usaBroll = (d) => ((d.tipo === 'animado' || d.tipo === 'narracao') && Object.hasOwn(BROLL, String(d.broll)) ? d.broll : null);
function blocoBroll(d) {
  const b = usaBroll(d); if (!b) return [];
  return ['', 'IMAGENS DO BANCO DE MÍDIA (o usuário pediu; o programa busca e baixa sozinho pelo que você escrever):',
    `- Quantidade: ${BROLL[b]}.`,
    '- Cada linha fica logo depois da fala que ela ilustra e tem exatamente este formato, sozinha na linha:',
    '  B-ROLL: vídeo | busca em inglês | o que deve aparecer, em português',
    '  Exemplo: B-ROLL: vídeo | city night | rua movimentada à noite',
    '- O primeiro campo é "vídeo" (movimento: ruas, natureza, máquinas, pessoas) ou "foto" (fato histórico, documento, prédio, retrato, objeto).',
    '- A busca tem 2 ou 3 palavras simples em inglês (para vídeo, de preferência 2: quanto mais palavras, menos acha), de algo que se FILMA ou FOTOGRAFA. Ideia abstrata vira cena concreta ("inflação" → supermarket prices). Não repita a mesma busca.',
    '- São bancos livres: nada de cena de filme, série, jogo, marca, logotipo ou celebridade. Personagem histórico, lugar e evento real podem ser buscados pelo nome.',
    '- Nunca invente que a imagem é do fato narrado: se não existir imagem do próprio fato, peça uma ilustrativa (lugar, época, objeto).'];
}

export function montarPrompt(d, perfil = null) {
  const tipo = TIPOS[d.tipo] || TIPOS.fala;
  const tom = TONS[d.tom] || TONS.informativo;
  const dur = DURACOES[d.duracao] || DURACOES[30];
  return [
    'Você é roteirista de vídeos para redes sociais (Reels, TikTok, YouTube Shorts, Kwai e YouTube). Escreva em português do Brasil.',
    'Não use ferramentas: responda só com o roteiro, pronto para o usuário copiar e colar.',
    '',
    `IDEIA DO USUÁRIO: «${String(d.ideia).slice(0, 4000)}»`,
    `Tipo de vídeo: ${tipo}. Tom: ${tom}. Duração: ${dur}.`,
    d.publico ? `Público: ${String(d.publico).slice(0, 300)}.` : '',
    d.chamada ? `Chamada final que o usuário quer: «${String(d.chamada).slice(0, 200)}».` : perfil ? 'Termine com uma chamada para ação no mesmo jeito dos textos-modelo do canal.' : 'Termine com uma chamada para ação que combine com o assunto (comentar, seguir, salvar ou comprar).',
    '',
    perfil ? blocoDoPerfil(perfil) : '',
    '',
    d.gancho ? `Gancho que o usuário escolheu (adapte ao assunto): «${String(d.gancho).slice(0, 200)}».` : '',
    blocoGanchos(),
    '',
    perfil ? 'Regras gerais (quando o perfil do canal mandar diferente, vale o perfil):' : 'Regras de roteiro que funcionam:',
    '- GANCHO nos primeiros 1,5 segundos: uma frase curta que prende (pergunta, promessa, número ou afirmação forte). Nada de "oi, gente".',
    '- Frases curtas, faladas, fáceis de ler em voz alta. Uma ideia por frase. Ritmo: algo novo a cada 3 a 6 segundos.',
    '- Respeite a duração pedida (conte as palavras).',
    '- Se citar números, leis, preços ou datas, marque com [CONFERIR] para o usuário verificar.',
    ...(d.tipo === 'animado' || d.tipo === 'narracao' ? ['- História com personagens que falam: cada fala numa linha com o nome antes, "MARIA: a fala dela" (o narrador é "NARRADOR:"), sempre com o mesmo nome; o que',
      '  não é falado fica em linhas "Na tela:". É assim que o programa junta a voz de cada personagem.'] : []),
    ...blocoBroll(d),
    '',
    'FORMATO DA RESPOSTA (texto simples, sem tabelas, sem markdown com # ou **):',
    'TÍTULO: <título curto do vídeo>',
    '',
    'ROTEIRO:',
    perfil ? '<o texto que vai ser falado/mostrado, no formato dos textos-modelo do canal; se eles não tiverem formato próprio, em blocos curtos com o tempo aproximado, ex.: [0:00–0:03] ...>'
      : '<o texto que vai ser falado/mostrado, em blocos curtos, cada bloco com o tempo aproximado, ex.: [0:00–0:03] ...>',
    d.tipo === 'animado' || d.tipo === 'tutorial' || d.tipo === 'narracao'
      ? '<em cada bloco, numa linha começando com "Na tela:", diga o que aparece (texto grande, ícone, cena, passo)>' : '<em cada bloco, numa linha começando com "Na tela:", sugira o texto que pula na tela ou o corte>',
    usaBroll(d) ? '<e as linhas "B-ROLL: vídeo ou foto | busca em inglês | o que deve aparecer", como explicado acima; mesmo que os textos-modelo não tenham essas linhas>' : null,
    '',
    'LEGENDA DO POST:',
    '<2 a 4 linhas para a descrição do post>',
    '',
    'HASHTAGS:',
    '<8 a 12 hashtags em uma linha>',
  ].filter((l) => l !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

const ocupados = new Map(); // um pedido por vez em cada tipo (roteiro, ideias, seo...)

// Pergunta qualquer coisa ao Claude Code do usuário, SEM ferramentas e sem salvar sessão (pasta temporária).
// Usado pelo gerador de roteiro e pela área YouTube (ideias parecidas, títulos, respostas).
// opções: { modelo, chave (trava: um por vez), aoCancelar(matar), aoEvento(ev), etapas: { pensando, escrevendo } }
export function perguntarClaude(prompt, { modelo: m = '', chave = 'roteiro', aoCancelar, aoEvento = () => {}, etapas = {} } = {}) {
  // IA, modelo e esforço: o modelo do pedido (vazio = a escolha guardada da tela), na IA escolhida (interface\ias.mjs)
  const { ia, modelo, esforco } = resolver(m || '');
  const A = adaptador(ia);
  if (ocupados.has(chave)) return Promise.reject(new Error(`O ${A.curto} ainda está respondendo o pedido anterior. Espere terminar.`));
  return new Promise((ok, falha) => {
    // pasta temporária: não carrega o CLAUDE.md do projeto nem grava nada nele
    let escrito = '', acabou = false, pensando = false, escrevendo = false;
    const escrever = (t) => {
      if (!escrevendo) { escrevendo = true; aoEvento({ tipo: 'etapa', txt: etapas.escrevendo || 'Escrevendo...' }); }
      escrito += t; aoEvento({ tipo: 'texto', delta: t });
    };
    aoEvento({ tipo: 'etapa', txt: `Chamando o ${A.nome}...` });
    const { proc, fim } = rodarIA({ ia, modo: 'pergunta', prompt, cwd: os.tmpdir(), modelo, esforco, aoEvento(ev) {
      if (ev.tipo === 'init') aoEvento({ tipo: 'etapa', txt: `${A.nome} conectado${ev.modelo ? ` (${ev.modelo})` : ''}` });
      if (ev.tipo === 'pensando' && !pensando) { pensando = true; aoEvento({ tipo: 'etapa', txt: etapas.pensando || 'Pensando...' }); }
      if (ev.tipo === 'delta') escrever(ev.texto);
      // IA que manda a resposta inteira de uma vez (Codex, Claude Code antigo); a que veio em pedaços já foi escrita
      if (ev.tipo === 'mensagem' && !ev.deDeltas) escrever((escrito ? '\n\n' : '') + ev.texto);
    } });
    ocupados.set(chave, proc);
    const solta = () => { if (ocupados.get(chave) === proc) ocupados.delete(chave); };
    const matar = () => { if (!acabou) pararIA(proc); };
    const limite = setTimeout(() => { matar(); falha(new Error(`O ${A.curto} demorou demais para responder. Tente de novo.`)); }, 5 * 60_000);
    aoCancelar?.(matar);
    fim.then((r) => {
      acabou = true; solta(); clearTimeout(limite);
      const texto = (r.texto || escrito).trim();
      if (r.ok && texto) return ok(texto);
      const t = [r.stderr, ...r.erros, texto].filter(Boolean).join('\n');
      falha(new Error(traduzirErroIA(ia, t).slice(0, 400) || `O ${A.curto} parou sem responder (código ${r.codigo}).`));
    });
  });
}

// d = { ideia, tipo, tom, duracao, publico, chamada, modelo, broll ("apoio" | "documentario": linhas B-ROLL do banco de mídia), perfil (id do perfil de roteiro, opcional) }  → Promise<texto>
// aoEvento(ev) recebe o andamento ao vivo (para a janela da tela):
//   { tipo: 'etapa', txt }  ·  { tipo: 'texto', delta }  (pedaço do roteiro sendo escrito)
export function gerarRoteiro(d, aoCancelar, aoEvento = () => {}) {
  if (!String(d.ideia || '').trim()) return Promise.reject(new Error('Escreva a ideia do vídeo.'));
  if (ocupados.has('roteiro')) return Promise.reject(new Error('Já estou escrevendo um roteiro. Espere terminar.'));
  const perfil = d.perfil ? lerPerfil(d.perfil) : null;
  if (d.perfil && !perfil) return Promise.reject(new Error('Esse perfil de roteiro não existe mais. Escolha outro.'));
  return perguntarClaude(montarPrompt(d, perfil), { modelo: d.modelo, chave: 'roteiro', aoCancelar, aoEvento,
    etapas: { pensando: 'Pensando no gancho e na estrutura...', escrevendo: 'Escrevendo o roteiro...' } });
}
