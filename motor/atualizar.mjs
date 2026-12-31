// =====================================================================================
// Kaiten Studio — ATUALIZAÇÃO. Só Node puro: funciona mesmo com node_modules quebrado.
//
// A versão nova vem SEMPRE de uma VERSÃO PUBLICADA no GitHub (release com etiqueta vX.Y.Z de fabricadeideiapro-lab/kaiten-studio),
// nunca do topo do main. Rascunho e versão de teste não contam; sem versão publicada, não há atualização.
//   - pasta clonada com git (tem .git e o git está instalado): git fetch da etiqueta + avança para ela. Arquivo do programa
//     mudado neste computador que a versão nova também muda → o do usuário é guardado (projetos\atualizacao-<versão>\seu\)
//     e volta pelo Claude; mudanças em arquivos que a versão nova não mexe continuam onde estão. Commits locais ficam num ramo
//     "kaiten-antes-de-atualizar-<data>".
//   - pasta sem git (baixada como .zip): baixa o .zip do commit da etiqueta e aplica com o mesmo cuidado do pacote .zip (abaixo).
//     O commit instalado fica em %APPDATA%\Kaiten Studio\atualizacao\github.json.
//   "Tem atualização" = o número da versão publicada é maior que o da instalada.
//
//   node motor\atualizar.mjs --verificar          confere no GitHub se tem atualização
//   node motor\atualizar.mjs --agora [--sem-npm]  confere no GitHub e já atualiza, sem perguntas
//   node motor\atualizar.mjs --zip ARQ.zip        prepara e aplica um pacote .zip (Kaiten Studio-x.y.z.zip)
//   node motor\atualizar.mjs --aplicar            aplica a atualização já preparada (a tela "Atualizações" prepara)
//        [--esperar PID] [--reabrir]               (versões até a 2.1.0; hoje a tela usa a motor\oficina.mjs)
//   node motor\atualizar.mjs --voltar             volta para a versão de antes da última atualização
//        [--perguntar]                             (o "Abrir Kaiten Studio.bat" usa quando o programa não abre: só pergunta se a falha
//                                                  veio logo depois de atualizar; sai com 0 se voltou, 1 se não)
//   node motor\atualizar.mjs --assistente         o "Atualizar Kaiten Studio.bat": rodando no pacote NOVO extraído,
//                                                 pergunta onde está a instalação antiga; rodando na instalação,
//                                                 procura na internet ou pede o .zip
//
// Como não estraga o que é do usuário:
//   - nunca toca em projetos\, sons\, cenas\ (cenas criadas pelo usuário), premium\ (Kit Premium), modelos-voz\, node_modules\, pastas trabalho\, motor\instalacao.json, ícone…
//   - cada pacote leva motor\arquivos.json (impressão digital de cada arquivo) e motor\versoes-anteriores.json
//     (a das versões vendidas antes). Com isso dá para saber se um arquivo do programa foi MUDADO neste computador
//     (ex.: estilos criados pelo usuário com o Claude mexem no motor\visuais.mjs e na skill video-animado):
//       arquivo igual ao original → troca pelo novo · mudado aqui → instala o novo e guarda o do usuário em
//       projetos\atualizacao-<versão>\seu\ (+ original\ = como veio) para o Claude trazer as mudanças de volta.
//     Sem pacote: o original vem da cópia guardada na última atualização (atualizacao\base), do git ou do GitHub (baseDaInstalacao).
//     Sem ter como saber o original, o arquivo diferente é guardado do mesmo jeito, mas ninguém diz que a mudança é do usuário
//     nem oferece a IA ("incerto" no preparada.json, no ultima.json e no pedido.json).
//   - arquivo que saiu do programa só é apagado se ninguém mexeu nele. fontes\fontes.json é mesclado.
//   - antes de trocar, guarda o que estava em %APPDATA%\Kaiten Studio\atualizacao\backup-<de>-para-<para>\;
//     se algo falhar no meio, desfaz sozinho. package-lock.json mudou → roda "npm.cmd ci".
// =====================================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { etapa, falha, reinstalarBibliotecas } from './bibliotecas.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PASTA_APP = path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'Kaiten Studio');
export const PASTA_ATU = path.join(PASTA_APP, 'atualizacao');
// de onde vem a versão nova: o repositório do GitHub (KAITEN_REPO_ATUALIZACAO troca, KAITEN_GIT_ATUALIZACAO troca o endereço do git: testes)
export const REPO = process.env.KAITEN_REPO_ATUALIZACAO || 'fabricadeideiapro-lab/kaiten-studio';
const TETO_CONFERIR = 30; // no máximo quantos arquivos diferentes o programa pergunta ao GitHub se já foram publicados (conferirPublicados)
const RAMO = 'main'; // só para comparar os arquivos de quem instalou pelo .zip (prepararBaseGithub); a versão nova nunca vem daqui
const URL_GIT = process.env.KAITEN_GIT_ATUALIZACAO || `https://github.com/${REPO}.git`;
const REF_GIT = 'refs/kaiten/atualizacao'; // onde o fetch guarda a etiqueta da versão publicada
const NOME_PACOTE = 'kaiten-studio';
const MESCLAR_JSON = ['fontes/fontes.json'];
const SEMPRE_TROCAR = ['motor/arquivos.json', 'motor/versoes-anteriores.json', 'package.json', 'package-lock.json'];

const arq = {
  preparada: path.join(PASTA_ATU, 'preparada.json'),   // pacote extraído e conferido, esperando o "Atualizar agora"
  aplicar: path.join(PASTA_ATU, 'aplicar.json'),       // usuário confirmou: aplicar ao fechar/abrir
  aplicando: path.join(PASTA_ATU, 'aplicando.json'),   // diário da troca (se cair no meio, desfaz)
  ultima: path.join(PASTA_ATU, 'ultima.json'),         // resultado da última atualização (a tela mostra)
  verificacao: path.join(PASTA_ATU, 'verificacao.json'),
  novo: path.join(PASTA_ATU, 'novo'),                  // pacote novo extraído
  base: path.join(PASTA_ATU, 'base'),                  // cópia original da versão instalada (para comparar na próxima)
  github: path.join(PASTA_ATU, 'github.json'),         // commit do GitHub instalado em cada pasta (instalações sem git)
  baseGithub: path.join(PASTA_ATU, 'base-github.json'),// impressões digitais (git) de como os arquivos vieram do GitHub
};

const rel = (raiz, f) => path.relative(raiz, f).split(path.sep).join('/');
const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const gravarJson = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 1)); };
export const hashArquivo = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/** o que nunca é tocado pela atualização (é do usuário ou é gerado neste computador) */
export function protegido(r) {
  const p = r.split('/');
  if (['projetos', 'sons', 'cenas', 'estilos', 'modelos-voz', 'node_modules', 'pacote', 'examples-libs', '.git', '.github', 'premium'].includes(p[0])) return true; // premium = Kit Premium (tem o instalador dele); .github = prints do README
  if (p.includes('trabalho')) return true;
  if (/^(motor\/instalacao\.json|interface\/icone\.(ico|png)|CLAUDE\.local\.md)$/i.test(r)) return true;
  if (p[0] === '.claude' && p.length > 1 && !['skills', 'docs'].includes(p[1])) return true; // settings do Claude Code do usuário
  return false;
}

// ------------------------------------------------------------------ versões
export const versaoDe = (raiz = RAIZ) => lerJson(path.join(raiz, 'package.json'))?.version || '0.0.0';
export function compararVersoes(a, b) {
  const pa = String(a).split(/[.-]/).map((x) => parseInt(x, 10) || 0), pb = String(b).split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return Math.sign(d); }
  return 0;
}

// ------------------------------------------------------------------ .zip (leitura, sem programa externo)
export function lerZip(arquivo) {
  const buf = fs.readFileSync(arquivo);
  let fim = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66_000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error('Esse arquivo não é um .zip válido.');
  const total = buf.readUInt16LE(fim + 10);
  let pos = buf.readUInt32LE(fim + 16);
  if (pos === 0xFFFFFFFF) throw new Error('Esse .zip usa um formato que o atualizador não lê (ZIP64). Use o pacote original do Kaiten Studio.');
  const entradas = [];
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error('O .zip está corrompido (baixe de novo).');
    const flags = buf.readUInt16LE(pos + 8), metodo = buf.readUInt16LE(pos + 10);
    const tamComp = buf.readUInt32LE(pos + 20), tam = buf.readUInt32LE(pos + 24);
    const n = buf.readUInt16LE(pos + 28), x = buf.readUInt16LE(pos + 30), c = buf.readUInt16LE(pos + 32);
    const off = buf.readUInt32LE(pos + 42);
    const nome = buf.subarray(pos + 46, pos + 46 + n).toString(flags & 0x800 ? 'utf8' : 'latin1').replace(/\\/g, '/');
    entradas.push({ nome, metodo, tamComp, tam, off });
    pos += 46 + n + x + c;
  }
  const dados = (e, maximo = 0) => { // maximo = trava para .zip que "incha" demais ao abrir (estilos de terceiros)
    const n = buf.readUInt16LE(e.off + 26), x = buf.readUInt16LE(e.off + 28);
    const corpo = buf.subarray(e.off + 30 + n + x, e.off + 30 + n + x + e.tamComp);
    if (e.metodo === 0) return Buffer.from(corpo);
    if (e.metodo === 8) return zlib.inflateRawSync(corpo, maximo ? { maxOutputLength: maximo } : {});
    throw new Error(`O .zip usa uma compressão que o atualizador não lê (${e.nome}).`);
  };
  return { entradas, dados };
}

/** extrai o pacote em `destino`, tirando a pasta de cima (Kaiten Studio-x.y.z/). Recusa caminhos que saem da pasta. */
export function extrairPacote(arquivo, destino) {
  const { entradas, dados } = lerZip(arquivo);
  const arquivos = entradas.filter((e) => !e.nome.endsWith('/'));
  const topo = arquivos.length && arquivos.every((e) => e.nome.includes('/') && e.nome.split('/')[0] === arquivos[0].nome.split('/')[0]) ? arquivos[0].nome.split('/')[0] + '/' : '';
  fs.rmSync(destino, { recursive: true, force: true });
  fs.mkdirSync(destino, { recursive: true });
  for (const e of entradas) {
    const r = e.nome.slice(topo.length);
    if (!r) continue;
    if (r.split('/').some((p) => p === '..') || path.isAbsolute(r) || /^[a-z]:/i.test(r)) throw new Error(`O .zip tem um caminho inválido (${e.nome}).`);
    const alvo = path.join(destino, r);
    if (e.nome.endsWith('/')) { fs.mkdirSync(alvo, { recursive: true }); continue; }
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.writeFileSync(alvo, dados(e));
  }
}

/** todos os arquivos de uma pasta → { 'motor/x.mjs': caminho } (sem os protegidos) */
function listar(raiz, pasta = raiz, saida = {}) {
  if (!fs.existsSync(pasta)) return saida;
  for (const d of fs.readdirSync(pasta, { withFileTypes: true })) {
    const f = path.join(pasta, d.name), r = rel(raiz, f);
    if (protegido(r)) continue;
    if (d.isDirectory()) listar(raiz, f, saida); else saida[r] = f;
  }
  return saida;
}

/** impressão digital do git de um arquivo (a mesma que o GitHub mostra na árvore do commit) */
const blobGit = (f) => { const b = fs.readFileSync(f); return crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); };
const chaveRaiz = (raiz) => path.resolve(raiz).toLowerCase();

/** a cópia original guardada pela última atualização (atualizacao\base) é desta pasta e da versão que está nela? */
function temCopiaOriginal(raiz) {
  const u = lerJson(arq.ultima), v = u?.voltar;
  return !!v && v.modo === 'zip' && !u.voltou && chaveRaiz(v.raiz) === chaveRaiz(raiz) && u.para === versaoDe(raiz) && versaoDe(arq.base) === u.para;
}
/** o base-github.json é de um commit só, o instalado? (senão: os últimos commits e a etiqueta, ou só a etiqueta) */
const umCommitSo = (gh) => !!gh.sha && gh.exata !== false;
/** o que o GitHub disse sobre como os arquivos vieram (base-github.json), se vale para esta pasta e para o que está instalado nela agora */
function baseGithub(raiz) {
  const gh = lerJson(arq.baseGithub);
  if (!gh?.arquivos || !gh.raiz || chaveRaiz(gh.raiz) !== chaveRaiz(raiz) || (gh.sha || null) !== shaInstalado(raiz)) return null;
  return gh.versao && gh.versao !== versaoDe(raiz) ? null : gh;
}

/** o endereço é o do repositório oficial do programa? (com KAITEN_GIT_ATUALIZACAO, o oficial é ele: testes) */
function enderecoOficial(endereco) {
  const limpo = (u) => String(u || '').trim().replace(/\\/g, '/').replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase();
  const u = limpo(endereco), repo = REPO.toLowerCase();
  return process.env.KAITEN_GIT_ATUALIZACAO ? u === limpo(URL_GIT) : u.endsWith('/' + repo) || u.endsWith(':' + repo);
}
/** os endereços (remotes) de uma pasta com git: [{ nome, oficial }]. Vazio = a pessoa criou o git por cima da pasta; null = pasta sem git */
function enderecosGit(raiz) {
  const lista = fs.existsSync(path.join(raiz, '.git')) ? git(raiz, ['remote', '-v'], { ok: true }) : null;
  return lista === null ? null : lista.split('\n').map((l) => /^(\S+)\t(.+) \(fetch\)/.exec(l)).filter(Boolean).map(([, nome, endereco]) => ({ nome, oficial: enderecoOficial(endereco) }));
}
/**
 * pasta com git: o último commit, no caminho até o que está na pasta, que veio do endereço oficial (o que o programa publicou).
 * Conta os ramos desse endereço e a versão que o próprio programa buscou nele (REF_GIT): os ramos ficam parados no dia do clone, e o
 * "Atualizar agora" só mexe no REF_GIT. Commit que só existe num endereço da pessoa não conta: é mudança dela.
 * null = o git não tem como dizer o que é do programa (nada veio do endereço oficial, ou a história da pasta não veio de lá).
 */
function commitPublicado(raiz, enderecos) {
  const oficiais = enderecos.filter((e) => e.oficial).map((e) => `refs/remotes/${e.nome}`);
  const publicados = (git(raiz, ['for-each-ref', '--format=%(objectname)', REF_GIT, ...oficiais], { ok: true }) || '').split('\n').filter(Boolean);
  return publicados.length ? git(raiz, ['merge-base', 'HEAD', ...new Set(publicados)], { ok: true })?.trim() || null : null;
}
/**
 * pasta clonada (com git e algum endereço): só o git diz o que foi mudado nela. Comparar com o GitHub afirmaria errado, porque o git
 * pode ter trocado o fim de linha dos arquivos (no Windows) e aí nada bate.
 */
const clonada = (raiz) => !!enderecosGit(raiz)?.length;
/**
 * como os arquivos vieram na versão instalada: { caminhos, original(r, arquivo) } ou null (desconhecido).
 * Pacote .zip do vendedor → motor\arquivos.json / versoes-anteriores.json; atualizada por este programa → a cópia que ele guardou
 * (atualizacao\base); pasta clonada → o git; instalação vinda do GitHub → base-github.json.
 * duvida(r, arquivo) = não dá para afirmar que a diferença daquele arquivo é do usuário (pode ser de outro commit do programa).
 */
function baseDaInstalacao(raiz, novoDir) {
  const local = lerJson(path.join(raiz, 'motor', 'arquivos.json'))?.arquivos
    || (lerJson(path.join(novoDir, 'motor', 'versoes-anteriores.json')) || {})[versaoDe(raiz)];
  if (local) return { caminhos: Object.keys(local), exata: true, original: (r, f) => local[r] === hashArquivo(f) };
  if (temCopiaOriginal(raiz)) {
    const copia = listar(arq.base);
    return { caminhos: Object.keys(copia), exata: true, original: (r, f) => !!copia[r] && hashArquivo(copia[r]) === hashArquivo(f) };
  }
  const enderecos = enderecosGit(raiz), publicado = enderecos ? commitPublicado(raiz, enderecos) : null;
  if (publicado) { // o git diz o que foi mudado aqui (só dos arquivos da própria pasta: por isso não é "exata")
    const z = (...a) => git(raiz, ['-c', 'core.quotepath=off', ...a]).split('\0').filter(Boolean);
    // mudado aqui = fora de commit (status) ou em commit que o endereço oficial não tem (diferente do último commit que veio de lá)
    const rastreados = new Set(z('ls-files', '-z')), mudados = new Set([...z('status', '--porcelain=v1', '-z', '--untracked-files=no').map((l) => l.slice(3)),
      ...z('diff', '--name-only', '--no-renames', '-z', publicado, 'HEAD')]);
    return { caminhos: [...rastreados], exata: false, original: (r) => rastreados.has(r) && !mudados.has(r) };
  }
  if (enderecos?.length) return null; // pasta clonada sem nada do endereço oficial: fica "não sei" (o GitHub não serve de comparação: ver clonada)
  const gh = baseGithub(raiz); // exata = um commit só (o instalado); senão, os últimos commits
  if (gh) return { caminhos: Object.keys(gh.arquivos), exata: umCommitSo(gh), original: (r, f) => (gh.arquivos[r] || []).includes(blobGit(f)),
    // sem ser um commit só, arquivo diferente pode ter vindo de outro commit do programa: só é do usuário se o GitHub disse que nunca publicou aquele conteúdo
    duvida: umCommitSo(gh) ? null : (r, f) => !!gh.soEtiqueta || gh.daqui?.[r] !== blobGit(f) };
  return null;
}

// ------------------------------------------------------------------ plano da troca
/** compara a instalação (raiz) com o pacote novo (novoDir): o que adicionar, trocar, apagar e o que o usuário mudou */
export function planejar(raiz, novoDir) {
  const novos = listar(novoDir);
  const base = baseDaInstalacao(raiz, novoDir);
  // incerto = sem ter como saber se o arquivo diferente foi mudado aqui: é guardado igual, mas ninguém afirma que a mudança é do usuário
  const plano = { adicionar: [], trocar: [], conflitos: [], mesclar: [], apagar: [], mantidos: [], iguais: 0, temBase: !!base, incerto: !base };
  for (const [r, fNovo] of Object.entries(novos)) {
    const fLocal = path.join(raiz, r);
    if (!fs.existsSync(fLocal)) { plano.adicionar.push(r); continue; }
    const hLocal = hashArquivo(fLocal);
    if (hLocal === hashArquivo(fNovo)) { plano.iguais++; continue; }
    if (MESCLAR_JSON.includes(r)) plano.mesclar.push(r);
    else if (SEMPRE_TROCAR.includes(r) || base?.original(r, fLocal)) plano.trocar.push(r);
    else if (base?.exata && base.original(r, fNovo)) plano.mantidos.push(r); // a versão nova não mexeu nele: fica a mudança deste computador
    else plano.conflitos.push(r); // mudado neste computador (ou não dá para saber: plano.incerto): instala o novo e guarda o que estava
  }
  for (const r of base?.caminhos || []) {
    if (novos[r] || protegido(r)) continue;
    const fLocal = path.join(raiz, r);
    if (!fs.existsSync(fLocal)) continue;
    if (base.original(r, fLocal)) plano.apagar.push(r); else plano.mantidos.push(r);
  }
  if (base?.duvida) plano.incerto = plano.conflitos.some((r) => base.duvida(r, path.join(raiz, r)));
  return plano;
}

// ------------------------------------------------------------------ preparar (extrair + conferir)
/**
 * Prepara a atualização a partir de um .zip (ou de uma pasta já extraída, com `pasta`).
 * Grava preparada.json. Não muda nada na instalação.
 */
export function preparar({ zip, pasta, raiz = RAIZ, origem = 'arquivo', forcar = false, github = null } = {}) {
  fs.mkdirSync(PASTA_ATU, { recursive: true });
  let novoDir = pasta;
  if (zip) { extrairPacote(zip, arq.novo); novoDir = arq.novo; }
  const pkg = lerJson(path.join(novoDir, 'package.json'));
  if (pkg?.name !== NOME_PACOTE || !fs.existsSync(path.join(novoDir, 'interface', 'servidor.mjs')))
    throw new Error('Esse arquivo não é um pacote do Kaiten Studio (procure o Kaiten Studio-x.y.z.zip que você recebeu).');
  const de = versaoDe(raiz), para = pkg.version;
  if (github && para !== github.versao) throw new Error('A versão baixada não é a que foi publicada. Confira as atualizações de novo.');
  if (!forcar && compararVersoes(para, de) < 1) throw new Error(`Esse pacote é a versão ${para}, e a instalada já é a ${de}. Nada para atualizar.`);
  const plano = planejar(raiz, novoDir);
  const info = lerJson(path.join(novoDir, 'motor', 'arquivos.json')) || {};
  const prep = { de, para, origem, novoDir, raiz, em: new Date().toISOString(), novidades: github?.novidades || info.novidades || [], data: github?.data || info.data || null,
    sha: github?.sha || null, tag: github?.tag || null, rotulo: github ? rotulo(para, github.data) : para,
    resumo: { adicionar: plano.adicionar.length, trocar: plano.trocar.length + plano.mesclar.length, apagar: plano.apagar.length, iguais: plano.iguais },
    conflitos: plano.conflitos, incerto: plano.conflitos.length > 0 && plano.incerto,
    dependencias: plano.trocar.includes('package-lock.json') && bibliotecasMudaram(path.join(raiz, 'package-lock.json'), path.join(novoDir, 'package-lock.json')) };
  gravarJson(arq.preparada, prep);
  return prep;
}
/** prepara; se sobrar arquivo diferente sem dar para saber de quem é a mudança, busca como os arquivos vieram (GitHub) e confere de novo */
export async function prepararSabendo(opcoes = {}) {
  const raiz = opcoes.raiz || RAIZ, denovo = (p) => preparar({ ...opcoes, zip: null, pasta: p.novoDir });
  let prep = preparar(opcoes);
  if (prep.incerto && clonada(raiz)) return prep; // o git não soube dizer e o GitHub não serve de comparação: não gasta consulta
  if (prep.incerto && !baseVaga(raiz)) { await prepararBase(raiz); prep = denovo(prep); }
  if (prep.incerto && await conferirPublicados(raiz, prep.conflitos)) prep = denovo(prep);
  return prep;
}
/** a atualização pronta para aplicar (a do GitHub sem etiqueta foi preparada do main por um programa antigo: não vale) */
export function preparada() { const p = lerJson(arq.preparada); return p?.origem?.startsWith('GitHub') && !p.tag ? null : p; }
export function descartar() {
  for (const f of [arq.preparada, arq.aplicar]) fs.rmSync(f, { force: true });
  fs.rmSync(arq.novo, { recursive: true, force: true });
}
/** a tela confirmou: aplica quando o programa fechar (o .bat de abrir também aplica, se sobrar) */
export function marcarParaAplicar() { if (!preparada()) throw new Error('Nenhuma atualização preparada.'); gravarJson(arq.aplicar, { em: new Date().toISOString() }); }

// ------------------------------------------------------------------ aplicar
/** nome da pasta projetos\atualizacao-<id> (do GitHub a versão pode se repetir: leva o commit) */
const idDaMescla = (versao, sha) => (sha ? `${versao}-${sha.slice(0, 7)}` : versao);
function copiar(de, para) { fs.mkdirSync(path.dirname(para), { recursive: true }); fs.copyFileSync(de, para); }

/** desfaz uma troca que parou no meio (o diário aplicando.json diz o que já foi trocado) */
export function recuperar(log = console.log) {
  const d = lerJson(arq.aplicando);
  if (!d) return false;
  log('A última atualização parou no meio. Voltando os arquivos como estavam...');
  for (const r of [...d.feitos].reverse()) {
    const salvo = path.join(d.backup, r), alvo = path.join(d.raiz, r);
    try { if (fs.existsSync(salvo)) copiar(salvo, alvo); else fs.rmSync(alvo, { force: true }); } catch (e) { log(`  não consegui voltar ${r}: ${e.message}`); }
  }
  fs.rmSync(arq.aplicando, { force: true });
  log('Pronto: o Kaiten Studio voltou para a versão ' + d.de + '.');
  return true;
}

function mesclarFontes(local, novo) {
  const a = lerJson(local) || {}, b = lerJson(novo) || {};
  return JSON.stringify({ ...a, ...b, ...Object.fromEntries(Object.entries(a).filter(([, v]) => /enviada/i.test(v?.origem || ''))) }, null, 1);
}

/** as bibliotecas mudaram? (compara o package-lock sem o número de versão do próprio Kaiten Studio) */
function bibliotecasMudaram(localLock, novoLock, { textos = false } = {}) {
  const limpar = (x) => { let j; try { j = JSON.parse(textos ? x : fs.readFileSync(x, 'utf8')); } catch { return null; } delete j.version; if (j.packages?.['']) delete j.packages[''].version; return JSON.stringify(j); };
  const a = limpar(localLock), b = limpar(novoLock);
  return !a || !b || a !== b;
}

// depois de atualizar: roda o conferidor da instalação (o mesmo do "Instalar Kaiten Studio.bat") já com o código novo,
// para consertar sozinho o que a versão nova corrige (ex.: modelo do Whisper estragado) sem o cliente rodar o instalador.
// Não trava a atualização: se ele achar problema, só avisa (fica anotado em motor\instalacao.json).
function conferirInstalacao(raiz, log) {
  const script = path.join(raiz, 'motor', 'instalar.mjs');
  if (!fs.existsSync(script)) return null;
  etapa('conferir');
  log('\nConferindo a instalação (baixa o que estiver faltando ou estragado; pode levar alguns minutos na 1ª vez)...');
  const r = spawnSync(process.execPath, [script], { cwd: raiz, stdio: 'inherit', windowsHide: true });
  if (r.status !== 0) log('A conferência achou algo para arrumar (veja acima). O programa abre do mesmo jeito.');
  return r.status === 0;
}

function rodarNpm(raiz, log) {
  etapa('bibliotecas');
  log('As bibliotecas mudaram: precisa de internet.');
  const r = reinstalarBibliotecas(raiz, log); // se falhar, as de antes voltam para o lugar
  if (!r.ok) { log(r.motivo); falha(`A versão nova entrou, mas faltou instalar as bibliotecas. ${r.motivo}`); }
  return r.ok;
}

/**
 * Aplica a atualização preparada. Precisa do programa FECHADO (node_modules e arquivos abertos).
 * Devolve o resultado (também gravado em ultima.json).
 */
export function aplicar({ log = console.log, npm = true } = {}) {
  recuperar(log);
  const prep = preparada();
  if (!prep) throw new Error('Nenhuma atualização preparada.');
  if (prep.modo === 'git') return aplicarGit(prep, { log, npm });
  const raiz = prep.raiz || RAIZ, novoDir = prep.novoDir;
  if (!fs.existsSync(path.join(novoDir, 'package.json'))) { descartar(); throw new Error('Os arquivos da atualização sumiram. Prepare de novo.'); }
  const de = versaoDe(raiz), para = prep.para;
  const plano = planejar(raiz, novoDir);
  const precisaNpm = !fs.existsSync(path.join(raiz, 'node_modules')) ||
    (plano.trocar.includes('package-lock.json') && bibliotecasMudaram(path.join(raiz, 'package-lock.json'), path.join(novoDir, 'package-lock.json')));
  const backup = path.join(PASTA_ATU, `backup-${de}-para-${para}`);
  fs.rmSync(backup, { recursive: true, force: true });
  const diario = { de, para, raiz, backup, feitos: [] };
  gravarJson(arq.aplicando, diario);
  const passo = (r, fazer) => {
    const alvo = path.join(raiz, r);
    if (fs.existsSync(alvo)) copiar(alvo, path.join(backup, r));
    diario.feitos.push(r); gravarJson(arq.aplicando, diario);
    fazer(alvo);
  };
  const shaAntes = shaInstalado(raiz);
  etapa('arquivos');
  log(`Atualizando o Kaiten Studio ${de} → ${prep.rotulo || para}...`);
  try {
    for (const r of [...plano.adicionar, ...plano.trocar, ...plano.conflitos]) passo(r, (alvo) => copiar(path.join(novoDir, r), alvo));
    for (const r of plano.mesclar) passo(r, (alvo) => fs.writeFileSync(alvo, mesclarFontes(alvo, path.join(novoDir, r))));
    for (const r of plano.apagar) passo(r, (alvo) => fs.rmSync(alvo, { force: true }));
  } catch (e) {
    log(`Erro ao trocar os arquivos: ${e.message}`);
    recuperar(log);
    throw new Error(`Não consegui atualizar (${e.message}). Nada mudou: o Kaiten Studio continua na versão ${de}. Feche o programa e tente de novo.`);
  }
  fs.rmSync(arq.aplicando, { force: true });
  log(`  ${plano.adicionar.length} arquivos novos, ${plano.trocar.length + plano.mesclar.length} atualizados, ${plano.apagar.length} removidos.`);

  // arquivos que este computador tinha mudado: o novo já está no lugar; o do usuário vai para o Claude trazer de volta
  // (incerto = não deu para saber se a mudança é daqui: a cópia fica guardada do mesmo jeito, sem chamar a IA)
  let pastaMescla = null;
  const idMescla = idDaMescla(para, prep.sha), incerto = plano.conflitos.length > 0 && plano.incerto;
  if (plano.conflitos.length) {
    pastaMescla = path.join(raiz, 'projetos', `atualizacao-${idMescla}`);
    for (const r of plano.conflitos) {
      copiar(path.join(backup, r), path.join(pastaMescla, 'seu', r));
      const orig = path.join(arq.base, r);
      if (fs.existsSync(orig) && versaoDe(arq.base) === de) copiar(orig, path.join(pastaMescla, 'original', r));
    }
    gravarJson(path.join(pastaMescla, 'pedido.json'), { tipo: 'atualizacao', titulo: `Atualização ${de} → ${prep.rotulo || para}`, de, para: prep.rotulo || para, conflitos: plano.conflitos, incerto, status: 'pendente' });
    avisarGuardados(log, plano.conflitos.length, incerto, path.relative(raiz, pastaMescla));
  }

  let dependencias = null;
  if (precisaNpm) {
    dependencias = npm ? rodarNpm(raiz, log) : false;
    if (!dependencias) log('ATENÇÃO: as bibliotecas não foram instaladas. Abra o programa e use o botão "Consertar o Kaiten Studio" (menu Saúde do programa).');
  }

  // guarda a cópia original desta versão (para comparar na próxima atualização) e limpa o que sobrou
  try {
    fs.rmSync(arq.base, { recursive: true, force: true });
    if (path.resolve(novoDir) === path.resolve(arq.novo)) fs.renameSync(novoDir, arq.base);
    else fs.cpSync(novoDir, arq.base, { recursive: true, filter: (f) => !protegido(rel(novoDir, f) || '.') || f === novoDir });
  } catch {}
  if (prep.sha) anotarSha(raiz, prep.sha); // veio do GitHub: a próxima conferência compara com este commit
  const antigos = fs.readdirSync(PASTA_ATU).filter((n) => n.startsWith('backup-')).map((n) => ({ n, t: fs.statSync(path.join(PASTA_ATU, n)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { n } of antigos.slice(2)) fs.rmSync(path.join(PASTA_ATU, n), { recursive: true, force: true });
  for (const f of [arq.preparada, arq.aplicar]) fs.rmSync(f, { force: true });

  const resultado = { de, para, rotulo: prep.rotulo || para, sha: prep.sha || null, idMescla, em: new Date().toISOString(), novidades: prep.novidades || [], conflitos: plano.conflitos, incerto,
    pastaMescla: pastaMescla ? rel(raiz, pastaMescla) : null, dependencias, backup,
    voltar: { modo: 'zip', raiz, de: para, para: de, sha: shaAntes, backup, feitos: diario.feitos } };
  resultado.instalacao = dependencias === false ? null : conferirInstalacao(raiz, log);
  gravarJson(arq.ultima, resultado);
  log(`Pronto! Kaiten Studio ${prep.rotulo || para} instalado.`);
  return resultado;
}
export const ultima = () => lerJson(arq.ultima);
/** o que a atualização diz no fim sobre os arquivos que guardou */
function avisarGuardados(log, n, incerto, pasta) {
  if (incerto) {
    log(`  ${n} arquivo(s) do programa estavam diferentes do esperado, e não deu para conferir se a mudança foi feita neste computador.`);
    log(`  A versão nova foi instalada e a cópia de como eles estavam ficou guardada em ${pasta}. Se você não mudou nada no programa, não precisa fazer nada.`);
    return;
  }
  log(`  ${n} arquivo(s) tinham mudanças feitas neste computador (ex.: estilos criados por você).`);
  log('  A versão nova foi instalada e a sua foi guardada: na tela Atualizações, peça ao Claude para trazer suas mudanças de volta.');
}
/**
 * O programa abriu: anota no registro da última atualização se os arquivos guardados são mesmo mudanças deste computador.
 * Quem atualiza é o programa que já estava instalado; até a 3.1.4 ele não anotava e, sem base para comparar, guardava todo arquivo
 * diferente como "mudança sua". Dá para reconhecer esse caso pelo que ele deixou: nenhuma lista de arquivos de pacote e nenhum
 * base-github.json desta pasta, do commit de antes, gravado antes da troca (ele apagava o arquivo quando a busca falhava).
 * Se o que ficou foi a comparação com os últimos commits (pasta baixada como .zip, sem commit anotado), o arquivo guardado pode ser de
 * um commit mais antigo do programa: fica "não sei" e marcado (conferir) para o conferirRegistroAntigo perguntar ao GitHub.
 */
export function anotarIncerteza() {
  const u = ultima(), v = u?.voltar;
  if (!u?.conflitos?.length || typeof u.incerto === 'boolean') return;
  let incerto = false, conferir;
  if (v?.modo === 'zip' && typeof v.raiz === 'string' && typeof v.backup === 'string'
    && !['arquivos.json', 'versoes-anteriores.json'].some((n) => fs.existsSync(path.join(v.raiz, 'motor', n))) && !fs.existsSync(path.join(v.backup, 'motor', 'arquivos.json'))) {
    const gh = lerJson(arq.baseGithub);
    const tinhaBase = !!(gh?.arquivos && gh.raiz && chaveRaiz(gh.raiz) === chaveRaiz(v.raiz) && (gh.sha || null) === (v.sha || null) && Date.parse(gh.em) <= Date.parse(u.em));
    incerto = !tinhaBase || !umCommitSo(gh);
    if (tinhaBase && incerto) conferir = true;
  }
  gravarJson(arq.ultima, { ...u, incerto, conferir });
}
/**
 * O registro antigo marcado pelo anotarIncerteza: pergunta ao GitHub se o conteúdo de cada arquivo guardado já foi publicado.
 * Nenhum foi = são mudanças deste computador: o aviso e o botão da IA voltam. Algum foi (ou são mais arquivos do que o teto de
 * consultas) = fica "não sei". O GitHub não respondeu = tenta de novo na próxima vez que o programa abrir.
 */
export async function conferirRegistroAntigo() {
  const u = ultima(), raiz = u?.voltar?.raiz;
  if (u?.conferir !== true || !u.pastaMescla || typeof raiz !== 'string') return;
  let incerto = u.conflitos.length > TETO_CONFERIR;
  for (const r of incerto ? [] : u.conflitos) {
    const f = path.join(raiz, u.pastaMescla, 'seu', r);
    const publicado = fs.existsSync(f) ? await publicadoNoGithub(blobGit(f)) : true; // a cópia sumiu: não dá para afirmar nada
    if (publicado === null) return;
    if (publicado) { incerto = true; break; }
  }
  const agora = ultima(); // lido de novo: enquanto o GitHub respondia, o programa pode ter anotado outra coisa no registro (ex.: que abriu)
  if (agora?.em === u.em) gravarJson(arq.ultima, { ...agora, incerto, conferir: false }); // (outra atualização no meio: o registro já é outro)
}
/** o conserto reinstalou as bibliotecas: o aviso da última atualização não vale mais */
export function marcarBibliotecasOk() { const u = ultima(); if (u?.dependencias === false) gravarJson(arq.ultima, { ...u, dependencias: true }); }

// ------------------------------------------------------------------ voltar para a versão de antes da última atualização
/** dá para voltar? → { para } ou null (já voltou, a cópia de segurança sumiu, ou a pasta mudou depois) */
export function podeVoltar(raiz = RAIZ) {
  const u = ultima(), v = u?.voltar;
  if (!v || u.voltou || chaveRaiz(v.raiz) !== chaveRaiz(raiz) || versaoDe(raiz) !== v.de) return null;
  if (v.modo === 'git') return temGit(raiz) && shaInstalado(raiz) === u.sha && git(raiz, ['cat-file', '-e', `${v.sha}^{commit}`], { ok: true }) !== null ? { para: v.para } : null;
  return fs.existsSync(v.backup) ? { para: v.para } : null;
}
/** o programa abriu: a versão nova funciona (se um dia não abrir, a culpa não é da atualização) */
export function marcarAberta() { const u = ultima(); if (u && !u.abriu) gravarJson(arq.ultima, { ...u, abriu: true }); }
/** volta os arquivos do programa. Precisa do programa FECHADO. O que o usuário mudou depois da atualização fica guardado em projetos\\. */
export function voltar({ log = console.log, npm = true } = {}) {
  recuperar(log);
  const u = ultima(), v = u?.voltar;
  if (!podeVoltar(v?.raiz || RAIZ)) throw new Error('Não dá para voltar: a cópia da versão anterior não está mais aqui.');
  if (v.modo === 'git') return aplicarGit({ modo: 'git', voltar: true, raiz: v.raiz, sha: v.sha, para: v.para, rotulo: v.para, meus: v.meus, backupAntes: v.backup }, { log, npm });
  const raiz = v.raiz, backup = path.join(PASTA_ATU, `backup-volta-${v.de}-para-${v.para}`), pastaSeu = path.join(raiz, 'projetos', `atualizacao-volta-${Date.now()}`);
  const lockAntes = fs.readFileSync(path.join(raiz, 'package-lock.json'), 'utf8');
  fs.rmSync(backup, { recursive: true, force: true });
  const diario = { de: v.de, para: v.para, raiz, backup, feitos: [] };
  gravarJson(arq.aplicando, diario);
  etapa('arquivos');
  log(`Voltando o Kaiten Studio ${v.de} → ${v.para}...`);
  let guardados = 0;
  try {
    for (const r of v.feitos) {
      const alvo = path.join(raiz, r), antes = path.join(v.backup, r), original = path.join(arq.base, r);
      if (fs.existsSync(alvo)) {
        copiar(alvo, path.join(backup, r));
        if (fs.existsSync(original) && hashArquivo(original) !== hashArquivo(alvo)) { copiar(alvo, path.join(pastaSeu, 'seu', r)); guardados++; }
      }
      diario.feitos.push(r); gravarJson(arq.aplicando, diario);
      if (fs.existsSync(antes)) copiar(antes, alvo); else fs.rmSync(alvo, { force: true });
    }
  } catch (e) {
    recuperar(log);
    throw new Error(`Não consegui voltar (${e.message}). Nada mudou: o Kaiten Studio continua na versão ${v.de}.`);
  }
  fs.rmSync(arq.aplicando, { force: true });
  if (guardados) log(`  ${guardados} arquivo(s) mudados neste computador ficaram guardados em ${rel(raiz, pastaSeu)}.`);
  let dependencias = null;
  if (bibliotecasMudaram(lockAntes, fs.readFileSync(path.join(raiz, 'package-lock.json'), 'utf8'), { textos: true })) dependencias = npm ? rodarNpm(raiz, log) : false;
  anotarSha(raiz, v.sha);
  for (const f of [arq.preparada, arq.aplicar]) fs.rmSync(f, { force: true });
  fs.rmSync(arq.base, { recursive: true, force: true }); // era a cópia da versão que saiu
  const resultado = { de: v.de, para: v.para, rotulo: v.para, sha: v.sha, em: new Date().toISOString(), novidades: [], conflitos: [], pastaMescla: null, dependencias, backup, voltou: true, voltar: null };
  resultado.instalacao = dependencias === false ? null : conferirInstalacao(raiz, log);
  gravarJson(arq.ultima, resultado);
  log(`Pronto! Kaiten Studio ${v.para} de volta.`);
  return resultado;
}

// ------------------------------------------------------------------ GitHub (de onde vem a versão nova)
const rotulo = (versao, data) => { const d = data ? new Date(data) : null; return d && !isNaN(d) ? `${versao} de ${d.toLocaleDateString('pt-BR')}` : String(versao); };
const titulo = (mensagem) => String(mensagem || '').split('\n')[0].trim();

/** roda o git na pasta; erro vira exceção com a última linha do git (ou null, com ok: true) */
function git(raiz, args, { ok = false } = {}) {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (r.error || r.status !== 0) {
    if (ok) return null;
    throw new Error(`git ${args[0]}: ${String(r.stderr || r.error?.message || 'falhou').trim().split('\n').pop()}`);
  }
  return r.stdout;
}
/** a pasta foi clonada com git e o git está instalado? */
export const temGit = (raiz = RAIZ) => fs.existsSync(path.join(raiz, '.git')) && git(raiz, ['rev-parse', '--is-inside-work-tree'], { ok: true })?.trim() === 'true';

/** busca a etiqueta publicada (pelo "origin" se ele aponta para o repositório oficial; senão pelo endereço) → o commit dela */
function buscarGit(raiz, tag) {
  const oficial = !process.env.KAITEN_GIT_ATUALIZACAO && enderecoOficial(git(raiz, ['remote', 'get-url', 'origin'], { ok: true }));
  git(raiz, ['fetch', '--quiet', '--no-tags', oficial ? 'origin' : URL_GIT, `+refs/tags/${tag}:${REF_GIT}`]);
  return git(raiz, ['rev-parse', `${REF_GIT}^{commit}`]).trim();
}

/** commit do GitHub instalado nesta pasta (null = não se sabe: instalada por um pacote .zip) */
export function shaInstalado(raiz = RAIZ) {
  if (temGit(raiz)) return git(raiz, ['rev-parse', 'HEAD'], { ok: true })?.trim() || null;
  return (lerJson(arq.github) || {})[chaveRaiz(raiz)] || null;
}
function anotarSha(raiz, sha) { const g = lerJson(arq.github) || {}; g[chaveRaiz(raiz)] = sha; gravarJson(arq.github, g); }

async function githubApi(caminho) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${caminho}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Kaiten Studio' }, signal: AbortSignal.timeout(20_000) });
  if (r.status === 403 || r.status === 429) throw new Error('o GitHub pediu para esperar (limite de consultas); tente de novo daqui a 1 hora');
  if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
  return r.json();
}

/**
 * a lista "O que mudou" escrita no texto de uma versão publicada: as linhas que começam com "- " ou "* ", sem a marcação
 * (negrito, código, link). Se o texto tem o título "O que mudou", só as que vêm depois dele e antes do título seguinte.
 */
export function novidadesDoTexto(texto) {
  let linhas = String(texto ?? '').split(/\r?\n/);
  const eTitulo = (l) => /^#{1,6}\s/.test(l), comeco = linhas.findIndex((l) => eTitulo(l) && /o que mudou/i.test(l));
  if (comeco >= 0) { const fim = linhas.findIndex((l, i) => i > comeco && eTitulo(l)); linhas = linhas.slice(comeco + 1, fim < 0 ? linhas.length : fim); }
  return linhas.map((l) => /^[-*]\s+(.*)$/.exec(l)?.[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').trim()).filter(Boolean);
}

/**
 * a maior versão publicada: { tag, versao, novidades } ou null (nenhuma). Só release de verdade, com etiqueta vX.Y.Z.
 * novidades = o que foi escrito em cada versão publicada depois da instalada, a mais nova primeiro (vem nesta mesma consulta).
 */
async function versaoPublicada(instalada) {
  const l = (await githubApi('releases?per_page=100')).filter((r) => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name))
    .map((r) => ({ tag: r.tag_name, versao: r.tag_name.slice(1), texto: r.body })).sort((a, b) => compararVersoes(b.versao, a.versao));
  return l.length ? { tag: l[0].tag, versao: l[0].versao, novidades: l.filter((r) => compararVersoes(r.versao, instalada) > 0).flatMap((r) => novidadesDoTexto(r.texto)) } : null;
}

/**
 * Confere no GitHub se tem atualização. { fonte: 'github', modo: 'git'|'zip', disponivel, publicada, versao, tag, rotulo, sha, novidades, data, zip? }
 * O resultado fica guardado (a tela mostra sem perguntar de novo).
 */
export async function verificarOnline({ raiz = RAIZ } = {}) {
  const instalada = versaoDe(raiz);
  let v;
  try {
    const modo = temGit(raiz) ? 'git' : 'zip', pub = await versaoPublicada(instalada);
    if (!pub) v = { modo, sha: null, versao: instalada, disponivel: false, novidades: [], data: null };
    else if (modo === 'git') {
      const sha = buscarGit(raiz, pub.tag);
      const pkg = JSON.parse(git(raiz, ['show', `${sha}:package.json`]));
      const novidades = git(raiz, ['log', '--no-merges', '--format=%s', `HEAD..${sha}`]).split('\n').map((x) => x.trim()).filter(Boolean);
      v = { modo, sha, versao: pkg.version, disponivel: +git(raiz, ['rev-list', '--count', `HEAD..${sha}`]).trim() > 0,
        novidades: novidades.slice(0, 30), data: git(raiz, ['log', '-1', '--format=%cI', sha]).trim() };
    } else {
      const c = await githubApi(`commits/refs/tags/${pub.tag}`);
      const sha = c.sha, base = shaInstalado(raiz);
      let disponivel = base !== sha, novidades = base === sha ? [] : [titulo(c.commit?.message)];
      if (base && base !== sha) {
        try { const cmp = await githubApi(`compare/${base}...${sha}`); disponivel = cmp.ahead_by > 0; novidades = (cmp.commits || []).map((x) => titulo(x.commit?.message)).reverse(); } catch { }
      }
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${sha}/package.json`, { headers: { 'User-Agent': 'Kaiten Studio' }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
      v = { modo, sha, versao: (await r.json()).version, disponivel, novidades: novidades.filter(Boolean).slice(0, 30),
        data: c.commit?.committer?.date || null, zip: `https://codeload.github.com/${REPO}/zip/${sha}` };
    }
    if (pub && v.versao !== pub.versao) throw new Error(`a versão ${pub.tag} foi publicada com o número errado (${v.versao})`);
    Object.assign(v, { publicada: !!pub, tag: pub?.tag || null });
    // "O que mudou" = o que foi escrito nas versões publicadas; os títulos dos commits (acima) só valem quando nenhuma delas traz lista
    if (pub?.novidades.length) v.novidades = pub.novidades.slice(0, 30);
  } catch (e) {
    const semNet = ['AbortError', 'TimeoutError'].includes(e.name) || /fetch failed|could not resolve|unable to access/i.test(e.message);
    throw new Error(`Não consegui conferir as atualizações no GitHub (${semNet ? 'sem resposta da internet' : e.message}).`);
  }
  if (compararVersoes(v.versao, instalada) < 1) v.disponivel = false; // só número maior: nunca volta para uma versão mais velha
  v = { fonte: 'github', instalada, ...v, rotulo: rotulo(v.versao, v.data), conferidoEm: new Date().toISOString() };
  gravarJson(arq.verificacao, v);
  return v;
}
export const ultimaVerificacao = () => lerJson(arq.verificacao);
/** a atualização conferida ainda serve para esta pasta? (depois de atualizar, o commit instalado muda) */
export function aindaDisponivel(v, raiz = RAIZ) {
  if (!v?.disponivel) return false;
  if (v.fonte === 'github' && !v.tag) return false; // conferência de um programa antigo, que seguia o main
  return compararVersoes(v.versao, versaoDe(raiz)) > 0;
}

/** instalação sem git: como os arquivos vieram do GitHub (o commit instalado; sem ele, a etiqueta da versão e os últimos 10), para separar o que o usuário mudou */
async function prepararBaseGithub(raiz) {
  const sha = shaInstalado(raiz);
  let arvores = [];
  if (sha) try { arvores = [(await githubApi(`commits/${sha}`)).commit.tree.sha]; } catch { }
  const exata = arvores.length === 1;
  if (!arvores.length) {
    arvores = (await githubApi(`commits?sha=${RAMO}&per_page=10`)).map((c) => c.commit.tree.sha);
    try { arvores.push((await githubApi(`commits/refs/tags/v${versaoDe(raiz)}`)).commit.tree.sha); } catch { }
  }
  const arquivos = {};
  for (const a of arvores) {
    const t = await githubApi(`git/trees/${a}?recursive=1`);
    for (const it of t.tree || []) if (it.type === 'blob') { const l = (arquivos[it.path] ||= []); if (!l.includes(it.sha)) l.push(it.sha); }
  }
  gravarJson(arq.baseGithub, { raiz, sha, versao: versaoDe(raiz), exata, em: new Date().toISOString(), arquivos });
}
/**
 * O mesmo, sem gastar consulta (o GitHub recusa depois de 60 por hora): baixa o .zip do commit instalado ou, sem ele, o da etiqueta
 * da versão. Só com a etiqueta (soEtiqueta), arquivo igual ao dela não foi mexido; o diferente pode ser do usuário ou de quem
 * instalou pelo .zip do main, entre duas versões: não dá para afirmar.
 */
async function prepararBaseZip(raiz) {
  const sha = shaInstalado(raiz), temp = path.join(PASTA_ATU, 'base.zip.parcial');
  const r = await fetch(`https://codeload.github.com/${REPO}/zip/${sha || `refs/tags/v${versaoDe(raiz)}`}`, { headers: { 'User-Agent': 'Kaiten Studio' }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
  fs.writeFileSync(temp, Buffer.from(await r.arrayBuffer()));
  try {
    const { entradas, dados } = lerZip(temp), arquivos = {};
    for (const e of entradas) { // tira a pasta de cima (<repositório>-<versão>/)
      if (e.nome.endsWith('/') || !e.nome.includes('/')) continue;
      const b = dados(e); arquivos[e.nome.slice(e.nome.indexOf('/') + 1)] = [crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')];
    }
    if (!arquivos['package.json']) throw new Error('o .zip veio sem o programa');
    gravarJson(arq.baseGithub, { raiz, sha, versao: versaoDe(raiz), exata: !!sha, soEtiqueta: !sha, em: new Date().toISOString(), arquivos });
  } finally { fs.rmSync(temp, { force: true }); }
}
/** o GitHub já teve um arquivo com este conteúdo (impressão digital do git)? true, false, ou null = não deu para saber (limite de consultas, sem internet) */
async function publicadoNoGithub(blob) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/git/blobs/${blob}`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Kaiten Studio' }, signal: AbortSignal.timeout(20_000) });
    r.body?.cancel().catch(() => {}); // só a resposta interessa: o conteúdo não é baixado
    return r.status === 200 ? true : r.status === 404 ? false : null;
  } catch { return null; }
}
/** a base do GitHub desta pasta é vaga (os últimos commits e a etiqueta, sem o commit instalado)? */
function baseVaga(raiz) { const gh = baseGithub(raiz); return !!gh && !gh.soEtiqueta && !umCommitSo(gh); }
/**
 * Pasta baixada como .zip, sem commit anotado: o GitHub só disse como são os arquivos nos 10 últimos commits e na etiqueta, e um arquivo
 * diferente de todos eles pode ser de um commit mais antigo do programa (quem baixou o .zip do main entre duas versões). Pergunta ao
 * GitHub, arquivo por arquivo, se aquele conteúdo já foi publicado: sim = é do programa; não = mudança deste computador. A resposta fica
 * no base-github.json. Cada arquivo gasta 1 das 60 consultas por hora: acima do teto, ou se o GitHub recusar, fica sem saber.
 * → true se alguma resposta chegou (vale planejar de novo)
 */
async function conferirPublicados(raiz, caminhos) {
  const gh = baseVaga(raiz) ? baseGithub(raiz) : null;
  const falta = gh ? caminhos.map((r) => [r, blobGit(path.join(raiz, r))]).filter(([r, b]) => gh.daqui?.[r] !== b) : [];
  if (!falta.length || falta.length > TETO_CONFERIR) return false;
  let respondeu = false;
  for (const [r, b] of falta) {
    const publicado = await publicadoNoGithub(b);
    if (publicado === null) break;
    if (publicado) (gh.arquivos[r] ||= []).push(b); else (gh.daqui ||= {})[r] = b;
    respondeu = true;
  }
  if (respondeu) gravarJson(arq.baseGithub, gh);
  return respondeu;
}
/** descobre como os arquivos desta pasta vieram do GitHub. Não conseguiu = fica sem saber (e a atualização não afirma nada) */
export async function prepararBase(raiz = RAIZ) {
  fs.mkdirSync(PASTA_ATU, { recursive: true });
  try { await prepararBaseGithub(raiz); } catch { try { await prepararBaseZip(raiz); } catch { } }
}

/** baixa do GitHub e prepara (com git: só busca os commits; sem git: baixa o .zip do commit) */
export async function baixarEPreparar(info, aoProgresso = () => {}) {
  fs.mkdirSync(PASTA_ATU, { recursive: true });
  if (info.fonte === 'github' && info.modo === 'git' && temGit(RAIZ)) { aoProgresso({ baixado: 0, total: 0 }); return prepararGit(info); }
  if (info.fonte === 'github' && !temCopiaOriginal(RAIZ)) await prepararBase(RAIZ); // com a cópia guardada da última atualização, já sabe
  const destino = path.join(PASTA_ATU, `Kaiten Studio-${info.versao}.zip`), temp = destino + '.parcial';
  const r = await fetch(info.zip, { headers: { 'User-Agent': 'Kaiten Studio' } });
  if (!r.ok || !r.body) throw new Error(`Não consegui baixar a atualização (o servidor respondeu ${r.status}).`);
  const total = Number(r.headers.get('content-length')) || info.tamanho || 0;
  const h = crypto.createHash('sha256'); const fd = fs.openSync(temp, 'w'); let n = 0;
  try {
    for await (const pedaco of r.body) { const b = Buffer.from(pedaco); h.update(b); fs.writeSync(fd, b); n += b.length; aoProgresso({ baixado: n, total }); }
  } finally { fs.closeSync(fd); }
  if (info.sha256 && h.digest('hex') !== info.sha256) { fs.rmSync(temp, { force: true }); throw new Error('O arquivo baixado não confere (veio incompleto ou diferente). Tente de novo.'); }
  fs.renameSync(temp, destino);
  try {
    const opcoes = { origem: info.fonte === 'github' ? 'GitHub' : 'internet', github: info.fonte === 'github' ? info : null };
    let prep = preparar({ zip: destino, ...opcoes });
    if (prep.incerto && await conferirPublicados(RAIZ, prep.conflitos)) prep = preparar({ pasta: prep.novoDir, ...opcoes });
    return prep;
  } finally { fs.rmSync(destino, { force: true }); }
}

// ------------------------------------------------------------------ pasta com git: avança para a versão publicada
/** o que a atualização muda e o que o usuário mudou nesses mesmos arquivos */
function planoGit(raiz, sha) {
  const linhas = git(raiz, ['-c', 'core.quotepath=off', 'diff', '--name-status', '--no-renames', 'HEAD', sha]).split('\n').filter(Boolean).map((l) => l.split('\t'));
  const adicionados = linhas.filter(([s]) => s === 'A').map(([, r]) => r), apagados = linhas.filter(([s]) => s === 'D').map(([, r]) => r);
  const mudados = linhas.filter(([s]) => s !== 'A' && s !== 'D').map(([, r]) => r);
  const modificados = new Set(git(raiz, ['-c', 'core.quotepath=off', 'status', '--porcelain=v1', '-z', '--untracked-files=no']).split('\0').filter((l) => l.length > 3).map((l) => l.slice(3)));
  const tocados = [...adicionados, ...mudados, ...apagados];
  const descartar = tocados.filter((r) => modificados.has(r));                                  // mudados aqui E na versão nova
  const conflitos = descartar.filter((r) => !MESCLAR_JSON.includes(r) && !SEMPRE_TROCAR.includes(r));
  const noCaminho = adicionados.filter((r) => !modificados.has(r) && fs.existsSync(path.join(raiz, r))); // arquivo solto com o nome de um novo
  // a pasta recebeu a última versão por um .zip: para o git tudo o que veio nele parece mudado aqui. O que está igual à cópia
  // guardada daquela versão é do programa: sai do caminho como os outros, mas não é mudança do usuário
  const copia = temCopiaOriginal(raiz) ? listar(arq.base) : {};
  const doUsuario = (r) => !(copia[r] && fs.existsSync(path.join(raiz, r)) && hashArquivo(copia[r]) === hashArquivo(path.join(raiz, r)));
  return { adicionados, mudados, apagados, descartar, conflitos: conflitos.filter(doUsuario), noCaminho, soltos: noCaminho.filter(doUsuario), mesclar: descartar.filter((r) => MESCLAR_JSON.includes(r)) };
}

function prepararGit(info, raiz = RAIZ) {
  const sha = buscarGit(raiz, info.tag);
  if (sha !== info.sha) throw new Error('A versão publicada mudou depois da conferência. Confira as atualizações de novo.');
  const pkg = JSON.parse(git(raiz, ['show', `${sha}:package.json`]));
  const de = versaoDe(raiz);
  if (compararVersoes(pkg.version, de) < 1) throw new Error(`A versão publicada é a ${pkg.version}, e a instalada já é a ${de}. Nada para atualizar.`);
  const plano = planoGit(raiz, sha);
  const data = git(raiz, ['log', '-1', '--format=%cI', sha]).trim();
  const novidades = git(raiz, ['log', '--no-merges', '--format=%s', `HEAD..${sha}`]).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30);
  const lockNovo = git(raiz, ['show', `${sha}:package-lock.json`], { ok: true });
  let lockLocal = null; try { lockLocal = fs.readFileSync(path.join(raiz, 'package-lock.json'), 'utf8'); } catch { }
  const prep = { modo: 'git', de, para: pkg.version, rotulo: rotulo(pkg.version, data), sha, tag: info.tag, origem: 'GitHub (git)', raiz, em: new Date().toISOString(),
    novidades: info?.novidades?.length ? info.novidades : novidades, data, // a lista da conferência (o texto das versões publicadas) vale mais que os títulos dos commits
    resumo: { adicionar: plano.adicionados.length, trocar: plano.mudados.length, apagar: plano.apagados.length, iguais: 0 },
    conflitos: [...plano.conflitos, ...plano.soltos], incerto: false, // o git sabe o que foi mudado aqui
    dependencias: !fs.existsSync(path.join(raiz, 'node_modules')) || bibliotecasMudaram(lockLocal, lockNovo, { textos: true }) };
  gravarJson(arq.preparada, prep);
  return prep;
}

function aplicarGit(prep, { log = console.log, npm = true } = {}) {
  const raiz = prep.raiz || RAIZ, sha = prep.sha, de = versaoDe(raiz), para = prep.para;
  if (!temGit(raiz)) throw new Error('O git não está disponível nesta pasta. Rode o "Atualizar Kaiten Studio.bat" de novo.');
  if (git(raiz, ['cat-file', '-e', `${sha}^{commit}`], { ok: true }) === null && prep.tag) buscarGit(raiz, prep.tag);
  const head = git(raiz, ['rev-parse', 'HEAD']).trim();
  if (head === sha) { descartar(); log('Já está na versão mais nova.'); return { de, para, rotulo: prep.rotulo, sha, em: new Date().toISOString(), novidades: [], conflitos: [], pastaMescla: null, dependencias: null }; }
  const plano = planoGit(raiz, sha);
  let lockAntes = null; try { lockAntes = fs.readFileSync(path.join(raiz, 'package-lock.json'), 'utf8'); } catch { }
  const backup = path.join(PASTA_ATU, `backup-${de}-${head.slice(0, 7)}-para-${sha.slice(0, 7)}`);
  fs.rmSync(backup, { recursive: true, force: true });
  const guardar = [...plano.descartar, ...plano.noCaminho];
  for (const r of guardar) { const f = path.join(raiz, r); if (fs.existsSync(f)) copiar(f, path.join(backup, r)); }
  etapa('arquivos');
  log(`${prep.voltar ? 'Voltando' : 'Atualizando'} o Kaiten Studio ${de} → ${prep.rotulo || para} (GitHub)...`);
  let ramoGuardado = null;
  try {
    if (plano.descartar.length) git(raiz, ['checkout', 'HEAD', '--', ...plano.descartar]);
    for (const r of plano.noCaminho) fs.rmSync(path.join(raiz, r), { force: true });
    if (git(raiz, ['merge-base', '--is-ancestor', 'HEAD', sha], { ok: true }) !== null) git(raiz, ['merge', '--ff-only', '--quiet', sha]);
    else { // tem commits feitos neste computador: ficam guardados num ramo, e a pasta vai para a versão publicada
      // (voltando de versão, o commit atual é o do GitHub: não tem nada do usuário para guardar)
      if (!prep.voltar) ramoGuardado = `kaiten-antes-de-atualizar-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
      if (ramoGuardado) git(raiz, ['branch', '-f', ramoGuardado, 'HEAD']);
      git(raiz, ['reset', '--keep', '--quiet', sha]);
    }
  } catch (e) {
    for (const r of guardar) { const s = path.join(backup, r); if (fs.existsSync(s)) copiar(s, path.join(raiz, r)); }
    log(`Erro ao atualizar: ${e.message}`);
    throw new Error(`Não consegui atualizar (${e.message}). Nada mudou: o Kaiten Studio continua como estava. Feche o programa e tente de novo.`);
  }
  log(`  ${plano.adicionados.length} arquivos novos, ${plano.mudados.length} atualizados, ${plano.apagados.length} removidos.`);
  if (ramoGuardado) log(`  Os commits feitos neste computador ficaram no ramo "${ramoGuardado}".`);
  for (const r of plano.mesclar) { const meu = path.join(backup, r), alvo = path.join(raiz, r); if (fs.existsSync(meu) && fs.existsSync(alvo)) fs.writeFileSync(alvo, mesclarFontes(meu, alvo)); }
  // voltando: os arquivos que o usuário tinha mudado antes da atualização voltam do jeito dele
  for (const r of prep.voltar ? prep.meus || [] : []) { const s = path.join(prep.backupAntes, r); if (fs.existsSync(s)) copiar(s, path.join(raiz, r)); }

  // arquivos que este computador tinha mudado e que a versão nova também mudou: o do usuário vai para o Claude trazer de volta
  let pastaMescla = null;
  const idMescla = idDaMescla(para, sha);
  const guardados = [...plano.conflitos, ...plano.soltos];
  if (guardados.length) {
    pastaMescla = path.join(raiz, 'projetos', `atualizacao-${idMescla}`);
    for (const r of guardados) {
      const s = path.join(backup, r); if (fs.existsSync(s)) copiar(s, path.join(pastaMescla, 'seu', r));
      const orig = spawnSync('git', ['show', `${head}:${r}`], { cwd: raiz, windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
      if (orig.status === 0) { fs.mkdirSync(path.dirname(path.join(pastaMescla, 'original', r)), { recursive: true }); fs.writeFileSync(path.join(pastaMescla, 'original', r), orig.stdout); }
    }
    gravarJson(path.join(pastaMescla, 'pedido.json'), { tipo: 'atualizacao', titulo: `Atualização ${de} → ${prep.rotulo || para}`, de, para: prep.rotulo || para, conflitos: guardados, incerto: false, status: 'pendente' });
    avisarGuardados(log, guardados.length, false, path.relative(raiz, pastaMescla));
  }

  let dependencias = null;
  let lockDepois = null; try { lockDepois = fs.readFileSync(path.join(raiz, 'package-lock.json'), 'utf8'); } catch { }
  if (!fs.existsSync(path.join(raiz, 'node_modules')) || bibliotecasMudaram(lockAntes, lockDepois, { textos: true })) {
    dependencias = npm ? rodarNpm(raiz, log) : false;
    if (!dependencias) log('ATENÇÃO: as bibliotecas não foram instaladas. Abra o programa e use o botão "Consertar o Kaiten Studio" (menu Saúde do programa).');
  }
  const antigos = fs.readdirSync(PASTA_ATU).filter((n) => n.startsWith('backup-')).map((n) => ({ n, t: fs.statSync(path.join(PASTA_ATU, n)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { n } of antigos.slice(2)) fs.rmSync(path.join(PASTA_ATU, n), { recursive: true, force: true });
  for (const f of [arq.preparada, arq.aplicar]) fs.rmSync(f, { force: true });
  const resultado = { de, para, rotulo: prep.rotulo || para, sha, idMescla, em: new Date().toISOString(), novidades: prep.novidades || [], conflitos: guardados, incerto: false,
    pastaMescla: pastaMescla ? rel(raiz, pastaMescla) : null, dependencias, backup, ramoGuardado,
    voltou: !!prep.voltar, voltar: prep.voltar ? null : { modo: 'git', raiz, de: para, para: de, sha: head, backup, meus: guardar } };
  resultado.instalacao = dependencias === false ? null : conferirInstalacao(raiz, log);
  gravarJson(arq.ultima, resultado);
  log(`Pronto! Kaiten Studio ${prep.rotulo || para} instalado.`);
  return resultado;
}


// ------------------------------------------------------------------ linha de comando
const tem = (n) => process.argv.includes('--' + n);
const valor = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function programaAberto() { try { return (await fetch('http://127.0.0.1:' + (process.env.PORTA || 4610) + '/api/info', { signal: AbortSignal.timeout(2000) })).ok; } catch { return false; } }
function pergunta(texto) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((ok) => rl.question(texto, (r) => { rl.close(); ok(String(r).trim()); }));
}
const sim = async (texto) => /^s/i.test(await pergunta(`${texto} (S/N) `));
function janelaWindows(tipo) {
  const script = tipo === 'pasta'
    ? `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'Escolha a pasta onde o Kaiten Studio ANTIGO está instalado (a que tem a pasta projetos)'; if ($d.ShowDialog() -eq 'OK') { $d.SelectedPath }`
    : `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.OpenFileDialog; $d.Title = 'Escolha o pacote Kaiten Studio-x.y.z.zip'; $d.Filter = 'Pacote do Kaiten Studio|*.zip'; if ($d.ShowDialog() -eq 'OK') { $d.FileName }`;
  try { return execFileSync('powershell.exe', ['-STA', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '[Console]::OutputEncoding = [Text.Encoding]::UTF8; ' + script], { encoding: 'utf8' }).trim() || null; }
  catch { return null; }
}
/** pergunta numa caixa do Windows (o atalho abre o .bat minimizado: ninguém veria a pergunta no console); sem ela, no console */
async function perguntarVolta(u, para) {
  const texto = `O Kaiten Studio ${u.para} não abriu depois da atualização. Voltar para a versão ${para}? Seus vídeos e projetos não são mexidos.`;
  if (process.platform === 'win32') {
    const script = `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.Form -Property @{TopMost=$true}; [System.Windows.Forms.MessageBox]::Show($f, '${texto}', 'Kaiten Studio', 'YesNo', 'Question')`;
    try { return execFileSync('powershell.exe', ['-STA', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { encoding: 'utf8', windowsHide: true }).trim() === 'Yes'; } catch { }
  }
  return sim(`\n ${texto}`);
}
async function esperarFechar() {
  while (await programaAberto()) {
    console.log('\n O Kaiten Studio está aberto. Feche a janela dele e espere uns 30 segundos.');
    await pergunta(' Depois aperte Enter para continuar... ');
  }
}
function mostrarPreparada(p) {
  console.log(`\n Versão instalada: ${p.de}  →  nova: ${p.rotulo || p.para}${p.origem?.startsWith('GitHub') ? ' (GitHub)' : ''}`);
  if (p.novidades?.length) { console.log('\n O que mudou:'); for (const n of p.novidades) console.log('  • ' + n); }
  console.log(`\n ${p.resumo.adicionar} arquivos novos · ${p.resumo.trocar} atualizados · ${p.resumo.apagar} removidos`);
  if (p.conflitos.length) console.log(p.incerto
    ? ` ${p.conflitos.length} arquivo(s) do programa estão diferentes do esperado, e não deu para conferir se a mudança foi feita neste computador. A versão nova entra e a cópia de como eles estão fica guardada na pasta projetos.`
    : ` ${p.conflitos.length} arquivo(s) foram mudados neste computador (ex.: estilos criados por você). A versão nova entra e a sua fica guardada para o Claude trazer de volta.`);
  console.log(' Seus vídeos, projetos, sons, fontes e marcas NÃO são mexidos.');
}

async function assistente() {
  console.log('\n ==========================================================\n    Atualizar o Kaiten Studio\n ==========================================================');
  let raiz = RAIZ, prep;
  const ehPacoteNovo = !fs.existsSync(path.join(RAIZ, 'node_modules')) && !fs.existsSync(path.join(RAIZ, 'motor', 'instalacao.json'));
  if (ehPacoteNovo) {
    console.log(`\n Este é o pacote da versão ${versaoDe(RAIZ)}. Agora escolha a pasta onde o Kaiten Studio que você já usa está instalado.`);
    await pergunta(' Aperte Enter para abrir a janela de escolher a pasta... ');
    raiz = janelaWindows('pasta');
    if (!raiz) { console.log(' Nenhuma pasta escolhida.'); return 1; }
    if (lerJson(path.join(raiz, 'package.json'))?.name !== NOME_PACOTE) { console.log(` A pasta ${raiz} não tem o Kaiten Studio instalado (procure a que tem "Abrir Kaiten Studio.bat" e a pasta projetos).`); return 1; }
    if (path.resolve(raiz) === path.resolve(RAIZ)) { console.log(' Essa é a pasta deste pacote. Escolha a instalação antiga.'); return 1; }
    await esperarFechar();
    prep = await prepararSabendo({ pasta: RAIZ, raiz, origem: 'pacote extraído' });
  } else {
    await esperarFechar();
    recuperar();
    prep = preparada();
    if (!prep) {
      console.log('\n Conferindo no GitHub se tem atualização...');
      if (fs.existsSync(path.join(RAIZ, '.git')) && !temGit(RAIZ)) console.log(' (O git não está instalado: a atualização vem pelo .zip do GitHub.)');
      try {
        const v = await verificarOnline();
        if (v.disponivel) {
          console.log(` Tem atualização: ${v.rotulo} (você tem a ${v.instalada}).`);
          if (v.novidades?.length) { console.log(' O que mudou:'); for (const n of v.novidades.slice(0, 12)) console.log('  • ' + n); }
          if (await sim(' Baixar agora?')) prep = await baixarEPreparar(v, ({ baixado, total }) => { if (baixado) process.stdout.write(`\r Baixando... ${total ? Math.round(100 * baixado / total) + '%' : (baixado / 1048576).toFixed(1) + ' MB'}   `); });
          console.log('');
        } else console.log(` ${semNovidade(v)}`);
      } catch (e) { console.log(' ' + e.message); }
      if (!prep && await sim('\n Você tem o arquivo .zip da versão nova no computador? Escolher o arquivo?')) {
        const zip = janelaWindows('zip');
        if (!zip) { console.log(' Nenhum arquivo escolhido.'); return 1; }
        prep = await prepararSabendo({ zip, origem: 'arquivo' });
      }
      if (!prep) return 0;
    }
  }
  mostrarPreparada(prep);
  if (!await sim('\n Atualizar agora?')) { console.log(' Nada foi mudado.'); if (!ehPacoteNovo) descartar(); return 0; }
  const r = aplicar();
  if (ehPacoteNovo) {
    descartar();
    console.log(`\n Tudo certo. Pode apagar esta pasta (${RAIZ}): o Kaiten Studio atualizado é o de ${raiz}.`);
  }
  if (r.conflitos.length && !r.incerto) console.log(' Abra o programa → menu Atualizações → "Trazer minhas mudanças de volta".');
  if (r.dependencias === false) return 1;
  return 0;
}

const semNovidade = (v) => (v.publicada ? `Já está na versão mais nova (${v.instalada}).` : `Não há atualização: nenhuma versão foi publicada ainda (instalada: ${v.instalada}).`);

async function principal() {
  if (tem('verificar')) {
    const v = await verificarOnline();
    console.log(v.disponivel ? `Tem atualização (${v.modo === 'git' ? 'git' : '.zip do GitHub'}): ${v.rotulo} (instalada: ${v.instalada})` : semNovidade(v));
    for (const n of v.novidades || []) console.log('  • ' + n);
    return 0;
  }
  if (tem('agora')) { // confere no GitHub e atualiza sem perguntas
    await esperarFechar(); recuperar();
    const v = await verificarOnline();
    if (!v.disponivel) { console.log(semNovidade(v)); return 0; }
    mostrarPreparada(await baixarEPreparar(v));
    const r = aplicar({ npm: !tem('sem-npm') });
    return r.dependencias === false && !tem('sem-npm') ? 1 : 0;
  }
  if (tem('voltar')) { // desfaz a última atualização (a tela Atualizações chama pela oficina.mjs)
    if (tem('perguntar')) {
      const u = ultima(), v = u && !u.abriu ? podeVoltar() : null;
      if (!v || !await perguntarVolta(u, v.para)) return 1;
    }
    if (process.env.KAITEN_OFICINA !== '1') await esperarFechar();
    try { return voltar({ npm: !tem('sem-npm') }).dependencias === false ? 1 : 0; } catch (e) { console.log('\n' + e.message); falha(e.message); return 1; }
  }
  if (tem('assistente')) return assistente();
  if (valor('zip')) { await esperarFechar(); mostrarPreparada(await prepararSabendo({ zip: path.resolve(valor('zip')), forcar: tem('forcar') })); aplicar(); return 0; }
  if (tem('aplicar')) {
    const pid = Number(valor('esperar'));
    if (pid) { console.log('Esperando o Kaiten Studio fechar...'); for (let i = 0; i < 120 && vivo(pid); i++) await esperar(500); }
    for (let i = 0; i < 30 && await programaAberto(); i++) await esperar(1000);
    let codigo = 0;
    try {
      if (!preparada()) { recuperar(); fs.rmSync(arq.aplicar, { force: true }); }
      else {
        const r = aplicar();
        if (r.dependencias === false) codigo = 1;
      }
    } catch (e) { console.log('\n' + e.message); falha(e.message); fs.rmSync(arq.aplicar, { force: true }); codigo = 1; } // sem o aplicar.json: não tenta de novo sozinho a cada abertura
    if (tem('reabrir')) {
      if (codigo) await pergunta('\n Aperte Enter para abrir o Kaiten Studio... ');
      const p = spawn(process.execPath, [path.join(RAIZ, 'interface', 'servidor.mjs'), '--janela'], { cwd: RAIZ, detached: true, stdio: 'ignore', windowsHide: true });
      p.unref();
      console.log('Abrindo o Kaiten Studio...');
      await esperar(1500);
    }
    return codigo;
  }
  console.log('Uso: node motor\\atualizar.mjs --verificar | --agora | --assistente | --zip ARQ.zip | --aplicar');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => { process.exitCode = c; }, async (e) => {
    console.log('\n ' + (e?.message || e));
    if (tem('assistente')) await pergunta(' Aperte Enter para fechar... ');
    process.exitCode = 1;
  });
}
