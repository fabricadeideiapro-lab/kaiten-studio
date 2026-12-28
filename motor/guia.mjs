// =====================================================================================
// Kaiten Studio — GUIA: só a parte das instruções que ESTE vídeo precisa (para a IA não ler o código do motor nem os outros estilos)
//   node motor\guia.mjs --estilo avatar            regras do estilo (programa + Kit Premium), o que ele já traz, o modelo e os campos das cenas dele
//   node motor\guia.mjs --cena lista,numero,3d     para que serve e TODOS os campos dessas cenas (também as da biblioteca cenas\ e de estilo importado)
//   node motor\guia.mjs --campos                   campos gerais do edicao.json do vídeo animado (o que não é de uma cena)
//   node motor\guia.mjs --campos editar            campos de outro script: editar | cortes | tutorial | carrossel | enxugar | musica | marca...
//   node motor\guia.mjs --secao "CENAS DO USUÁRIO" uma seção do referencia.md do vídeo animado (sem nome = lista as seções)
//   node motor\guia.mjs                            lista estilos e cenas
// Dá para juntar:  node motor\guia.mjs --estilo quiz --cena titulo,final --campos
//
// Nada é escrito aqui duas vezes. De onde sai cada coisa:
//   campos       comentário do topo de cada script (cena nova = documentar no topo do animado.mjs, no formato "    tipo   { campos }")
//   estilos      .claude\skills\video-animado\estilos\<id>.md + premium\docs\estilos\<id>.md. A linha "> Junto com este: a.md, b.md" no começo
//                de um guia traz os arquivos com regras comuns a vários estilos (nome começando com "_", na mesma pasta)
//   para que serve   tabela "Tipos de cena" do SKILL.md e estilos\_motion.md
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, PASTA_PREMIUM, temPremium, pastaExemplo } from './premium.mjs';
import { ESTILOS, ESTILO_PADRAO } from './visuais.mjs';
import { pacoteDoEstilo, regrasDoPacote } from './estilos.mjs';
import { listarCenas, lerCena } from './cenas.mjs';

const MOTOR = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.join(RAIZ, '.claude', 'skills', 'video-animado');
const COMUNS = ['titulo', 'texto', 'lista', 'numero', 'cards', 'comparacao', 'passos', 'grafico', 'tabela', 'imagem', 'video', 'alerta', 'pergunta', 'final', 'cinetico', 'terminal'];
const ler = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'); } catch { return ''; } };
const rel = (f) => path.relative(RAIZ, f);

/** o comentário do topo de um script, sem as barras */
export function cabecalho(script) {
  const o = [];
  for (const l of ler(path.join(MOTOR, script + '.mjs')).split('\n')) { if (l.startsWith('//')) o.push(l.slice(2)); else if (l.trim()) break; }
  return o.filter((l) => !/^ ?=+$/.test(l));
}

/** topo do animado.mjs → { geral: [linhas], cenas: Map(tipo → [linhas]) } */
export function camposAnimado() {
  const L = cabecalho('animado'), ini = L.findIndex((l) => /^ {3}tipo {2,}/.test(l)), tipos = L.findIndex((l) => /^ {3}Tipos:/.test(l));
  const geral = L.slice(ini, tipos), cenas = new Map();
  let atual = null, secao = [], naSecao = [];
  for (const l of L.slice(tipos + 1)) {
    const m = l.match(/^ {5}([a-z0-9-]+)\s+\{/);
    if (m) { atual = m[1]; if (!cenas.has(atual)) cenas.set(atual, []); cenas.get(atual).push(...secao, l); secao = []; naSecao.push(atual); } // tipo de cena novo
    else if (/^ {3}[A-ZÀ-Ú]{3}[A-ZÀ-Ú0-9 /]*( \(|:)/.test(l)) { // bloco novo ("VENDAS (estilo ...):")
      naSecao = []; const dona = [...cenas.keys()].find((c) => l.includes(`"${c}"`) && /mesm[oa]/.test(l)); // "o mesmo "ilha" com mais coisas"
      if (dona) { atual = dona; naSecao = [dona]; cenas.get(dona).push(l); secao = []; } else { atual = null; secao = [l]; }
    } else if (/^ {3}\S/.test(l)) { atual = null; secao = []; naSecao = []; geral.push(l); }                              // campo geral depois das cenas
    else if (/^ {5}\S/.test(l) && naSecao.length) for (const c of naSecao) cenas.get(c).push(l);                          // nota que vale para o bloco inteiro
    else if (atual) cenas.get(atual).push(l);
    else (secao.length ? secao : geral).push(l);
  }
  return { geral, cenas };
}

/** linhas da tabela "| `tipo` | para quê |" (SKILL.md e estilos\_motion.md) */
function paraQueServe(tipo) {
  for (const f of [path.join(SKILL, 'SKILL.md'), path.join(SKILL, 'estilos', '_motion.md')]) {
    const l = ler(f).split('\n').find((x) => x.startsWith(`| \`${tipo}\` |`)); if (l) return l.split(' | ').slice(1).join(' | ').replace(/\s*\|\s*$/, '');
  }
  return '';
}

export function guiaCena(tipo, campos = camposAnimado()) {
  const u = lerCena(tipo);
  if (u && !u.erro && !campos.cenas.has(tipo)) return [`### cena \`${tipo}\` (biblioteca do usuário: ${rel(u.dir || path.join(RAIZ, 'cenas', tipo))}) — ${u.nome || tipo}`, u.descricao || '',
    ...Object.entries(u.campos || {}).map(([k, v]) => `- ${k}: ${v}`), u.exemplo ? 'Exemplo: ' + JSON.stringify(u.exemplo) : ''].filter(Boolean).join('\n');
  const serve = paraQueServe(tipo), l = campos.cenas.get(tipo);
  if (!serve && !l) return null;
  return [`### cena \`${tipo}\``, serve, l ? l.join('\n') : ''].filter(Boolean).join('\n');
}

/** um guia + os arquivos comuns que ele cita. "ja" evita repetir */
function lerGuia(dir, arq, ja) {
  const f = path.join(dir, arq); if (ja.has(f)) return []; ja.add(f);
  const t = ler(f); if (!t) return [];
  const m = t.match(/^> Junto com este: (.+)$/m), resto = t.replace(/^> Junto com este: .+\n+/m, '').trimEnd();
  return [...(m ? m[1].split(',').flatMap((x) => lerGuia(dir, x.trim(), ja)) : []), resto];
}
/** estilo criado antes dos guias separados: a seção dele dentro do SKILL.md / referencia.md */
function secaoAntiga(id) {
  const o = [];
  for (const arq of ['SKILL.md', 'referencia.md']) {
    const L = ler(path.join(SKILL, arq)).split('\n');
    const h = L.findIndex((l) => /^#{3,4} /.test(l) && l.includes('`' + id + '`')); if (h >= 0) { let b = h + 1; while (b < L.length && !/^#{2,4} /.test(L[b])) b++; o.push(L.slice(h, b).join('\n')); }
    const i = L.findIndex((l) => l.startsWith('- `' + id + '`') || l.startsWith('- **`' + id + '`**')); if (i >= 0) { let b = i + 1; while (b < L.length && /^\s+\S/.test(L[b])) b++; o.push(L.slice(i, b).join('\n')); }
  }
  return o;
}

export function guiaEstilo(pedido) {
  const id = !pedido || pedido === 'livre' ? ESTILO_PADRAO : pedido, e = ESTILOS[id];
  if (!e) return null;
  const o = [`# Estilo \`${id}\` — ${e.nome}`, e.desc];
  if (pedido === 'livre') o.push('Pedido "livre": o roteiro manda em tudo; no edicao.json use "estilo": "padrao" (ou o estilo que o roteiro descrever: rode este guia com ele).');
  o.push('Já vem no estilo (não precisa escrever no edicao.json): ' + [e.paleta && `paleta ${e.paleta}`, `transição ${e.transicao}`, `música ${e.musica || 'nenhuma'}`, `títulos ${e.fonteTitulo}`, e.fonteTexto && `textos ${e.fonteTexto}`,
    e.legenda === false ? 'sem legenda (o texto da cena é a fala)' : e.legenda && `legenda ${JSON.stringify(e.legenda)}`].filter(Boolean).join(' · ') + '.');
  if (pacoteDoEstilo(id)) return [...o, ...regrasDoPacote(id)].join('\n'); // importado pronto (.zip): o guia é o GUIA.md dele
  const ja = new Set(), prog = lerGuia(path.join(SKILL, 'estilos'), id + '.md', ja), dirKit = path.join(PASTA_PREMIUM, 'docs', 'estilos');
  const kit = temPremium() ? lerGuia(dirKit, id + '.md', ja) : [];
  if (!prog.length) prog.push(...secaoAntiga(id));
  o.push(...prog, ...(kit.length ? ['', '## Do Kit Premium (se algo discordar do que está acima, vale o de cima)', ...kit] : []));
  if (temPremium() && !fs.existsSync(dirKit) && id !== ESTILO_PADRAO) o.push('Este Kit Premium é de uma versão anterior: as dicas deste estilo estão em premium\\docs\\kit.md ("Como tirar o melhor de cada estilo").');
  const pasta = pastaExemplo(id === ESTILO_PADRAO ? 'animado' : `animado-${id}`), arq = path.join(pasta, 'edicao.json');
  let tipos = []; try { tipos = [...new Set(JSON.parse(ler(arq)).cenas.map((c) => c.tipo))]; } catch {}
  if (tipos.length) {
    o.push('', `Modelo (parta dele): ${rel(arq)} — cenas: ${tipos.join(', ')}.`);
    const proprias = tipos.filter((t) => !COMUNS.includes(t)), campos = camposAnimado(), g = proprias.map((t) => guiaCena(t, campos)).filter(Boolean);
    if (g.length) o.push('', '## Campos das cenas próprias deste estilo', ...g);
    const outras = tipos.filter((t) => COMUNS.includes(t)); if (outras.length) o.push('', `Campos das outras: node motor\\guia.mjs --cena ${outras.join(',')}`);
  }
  return o.join('\n');
}

// ---------------------------------------------------------------- terminal
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf('--' + n); if (i < 0) return null; const v = process.argv[i + 1]; return v && !v.startsWith('--') ? v : ''; };
  const saida = []; let erro = false;
  const E = arg('estilo'), C = arg('cena'), K = arg('campos'), S = arg('secao'), campos = camposAnimado();
  const nomesCenas = () => [...campos.cenas.keys()].join(', ');
  if (E !== null) { const g = guiaEstilo(E); if (g) saida.push(g); else { erro = true; saida.push(`Estilo "${E}" não existe aqui. Opções: ${Object.keys(ESTILOS).join(', ')}.`); } }
  if (C) for (const t of C.split(',').map((x) => x.trim()).filter(Boolean)) { const g = guiaCena(t, campos); if (g) saida.push(g); else { erro = true; saida.push(`Cena "${t}" não existe. Do motor: ${nomesCenas()}. Do usuário: ${listarCenas().map((c) => c.id).join(', ') || 'nenhuma'}.`); } }
  if (K === '') saida.push('### campos gerais do edicao.json (vídeo animado)', campos.geral.join('\n'));
  else if (K) { const l = /^[\w-]+$/.test(K) ? cabecalho(K) : []; if (l.length) saida.push(l.join('\n')); else { erro = true; saida.push(`Não achei motor\\${K}.mjs.`); } }
  if (S !== null) {
    const L = ler(path.join(SKILL, 'referencia.md')).split('\n'), tit = L.map((l, i) => [l, i]).filter(([l]) => l.startsWith('## '));
    const a = S && tit.find(([l]) => l.toLowerCase().includes(S.toLowerCase()));
    if (a) { let b = a[1] + 1; while (b < L.length && !L[b].startsWith('## ')) b++; saida.push(L.slice(a[1], b).join('\n').trimEnd()); }
    else { erro = !!S; saida.push('Seções do referencia.md:', ...tit.map(([l]) => '  ' + l.slice(3))); }
  }
  if (!saida.length) saida.push('Estilos: ' + Object.keys(ESTILOS).join(', '), 'Cenas do motor: ' + nomesCenas(), 'Cenas do usuário: ' + (listarCenas().map((c) => c.id).join(', ') || 'nenhuma'),
    '', 'node motor\\guia.mjs --estilo <id> · --cena a,b,c · --campos [script] · --secao "NOME"');
  console.log(saida.join('\n\n').replace(/\n{3,}/g, '\n\n'));
  process.exit(erro ? 1 : 0);
}
