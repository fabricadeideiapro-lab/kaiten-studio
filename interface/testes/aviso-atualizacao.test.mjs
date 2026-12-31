// Tela Atualizações: "mudanças suas" e o botão da IA só para quem mexeu de verdade. Quando o programa não sabe, ele diz onde guardou
// a cópia e não chama a IA. GitHub e IA DE MENTIRA (não gasta consulta nem conta de ninguém).
// O nome do arquivo conta: os testes rodam em ordem alfabética, três arquivos de cada vez. Com um nome que o punha entre os primeiros,
// este abria a tela junto com o andamento e o aparencia, com o navegador ainda frio, e no Windows do GitHub nenhum dos três abria em 8 s.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RAIZ, abrirPrograma, abrirTela, api, espera, gravar, lerJson } from './apoio.mjs';

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-atu-tela-')), bin = path.join(T, 'bin'), casa = path.join(T, 'casa'), origem = path.join(T, 'origem');
const VERSAO = lerJson(RAIZ, 'package.json').version;
let prog, tela, atu;
// a IA de mentira anota o pedido que recebeu e termina sem fazer nada
const FALSO = `import fs from 'node:fs'; import path from 'node:path';
const a = process.argv.slice(2), T = ${JSON.stringify(T)};
if (a[0] === '--version') { console.log('9.9.9'); process.exit(0); }
if (a.includes('--help') || a[0] === 'help') { console.log('--effort --settings auth'); process.exit(0); }
if (a[0] === 'auth') { console.log('{"loggedIn":true}'); process.exit(0); }
let t = ''; for await (const b of process.stdin) t += b;
if (t.trim()) fs.writeFileSync(path.join(T, 'pedido-a-ia.txt'), t); // só o pedido de trabalho (a consulta de uso da conta não manda texto)
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'IA de mentira', num_turns: 1, total_cost_usd: 0 }));`;
const pedidoIA = () => { try { return fs.readFileSync(path.join(T, 'pedido-a-ia.txt'), 'utf8'); } catch { return null; } };
const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=teste', '-c', 'user.email=teste@localhost', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: origem, maxBuffer: 64 * 1024 * 1024 }); if (r.status !== 0) throw new Error(String(r.stderr)); return r.stdout; };

/** o registro da última atualização (ultima.json) e a pasta com as cópias guardadas. incerto: undefined = registro de antes de existir essa anotação */
function registrar(de, conflitos, incerto) {
  const id = `${VERSAO}-${de.replace(/\D/g, '')}`, pasta = `projetos/atualizacao-${id}`;
  for (const r of conflitos) { fs.mkdirSync(path.dirname(path.join(prog.raiz, pasta, 'seu', r)), { recursive: true }); fs.writeFileSync(path.join(prog.raiz, pasta, 'seu', r), 'como estava: ' + r); }
  if (conflitos.length) gravar(path.join(prog.raiz, pasta, 'pedido.json'), { tipo: 'atualizacao', titulo: `Atualização ${de} → ${VERSAO}`, de, para: VERSAO, conflitos, ...(incerto === undefined ? {} : { incerto }), status: 'pendente' });
  gravar(path.join(atu, 'ultima.json'), { de, para: VERSAO, rotulo: VERSAO, sha: null, idMescla: id, em: new Date().toISOString(), novidades: [], conflitos, ...(incerto === undefined ? {} : { incerto }),
    pastaMescla: conflitos.length ? pasta : null, dependencias: null, backup: path.join(atu, 'backup-nenhum'), abriu: true, voltar: { modo: 'zip', raiz: prog.raiz, de: VERSAO, para: de, sha: null, backup: path.join(atu, 'backup-nenhum'), feitos: conflitos } });
  return pasta;
}
/** abre a tela Atualizações e espera ela mostrar a atualização que saiu da versão `de` */
async function abrirAtualizacoes(de) {
  await tela.pag.evaluate(() => { irPara('inicio'); irPara('atualizacao'); });
  await tela.pag.waitForFunction((v) => document.querySelector('#at-ultima-txt')?.textContent.includes(v + ' →'), de);
  return tela.pag.evaluate(() => {
    const visivel = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; };
    return { aviso: visivel('#at-mescla-aviso') ? document.querySelector('#at-mescla-aviso').textContent : '', botao: visivel('#at-mesclar'), modelo: visivel('#at-mescla .sel-modelo') };
  });
}
/** pedido à tela como a própria tela faz (com a sessão dela) */
const pedir = (rota, corpo) => tela.pag.evaluate(async ([r, c]) => {
  const x = await fetch(r, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kaiten-Sessao': document.querySelector('meta[name="kaiten-sessao"]').content }, body: JSON.stringify(c) });
  return { status: x.status, d: await x.json().catch(() => ({})) };
}, [rota, corpo]);
const semErros = (antes) => assert.deepEqual(tela.erros.slice(antes), []);

/** abre um programa que só enxerga a IA e o GitHub de mentira */
async function abrirComFalsos(antes) {
  const novo = { PATH: bin + path.delimiter + process.env.PATH, USERPROFILE: casa, HOME: casa, KAITEN_TESTE_ORIGEM: origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio',
    NODE_OPTIONS: `--import=${pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href}` };
  const era = Object.fromEntries(Object.keys(novo).map((k) => [k, process.env[k]]));
  Object.assign(process.env, novo);
  try { return await abrirPrograma({ antes }); }
  finally { for (const [k, v] of Object.entries(era)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}

before(async () => {
  for (const d of [bin, casa, path.join(origem, 'interface')]) fs.mkdirSync(d, { recursive: true });
  const js = path.join(bin, 'falso.mjs'); fs.writeFileSync(js, FALSO);
  fs.writeFileSync(path.join(bin, 'claude.cmd'), `@"${process.execPath}" "${js}" %*\r\n`);
  fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`, { mode: 0o755 });
  // o GitHub de mentira tem a versão instalada (com etiqueta) e uma versão nova, que muda um arquivo do programa
  const pacote = (v) => gravar(path.join(origem, 'package.json'), { name: 'kaiten-studio', version: v, type: 'module' });
  pacote(VERSAO); fs.copyFileSync(path.join(RAIZ, 'interface', 'servidor.mjs'), path.join(origem, 'interface', 'servidor.mjs')); gravar(path.join(T, 'releases.json'), []);
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'instalada'); git('tag', '-a', 'v' + VERSAO, '-m', 'v' + VERSAO);
  pacote('99.0.0'); fs.appendFileSync(path.join(origem, 'interface', 'servidor.mjs'), '\n// versão nova\n'); git('add', '-A'); git('commit', '-q', '-m', 'nova');
  // o programa abre logo depois de uma atualização feita pela versão ANTIGA, que não achou como os arquivos vieram (GitHub recusando):
  // ela guardou 2 arquivos como "mudanças suas" e não anotou se sabia
  prog = await abrirComFalsos((appdata) => { prog = { raiz: path.join(path.dirname(appdata), 'Kaiten Studio') }; atu = path.join(appdata, 'Kaiten Studio', 'atualizacao'); registrar('3.0.1', ['README.md', 'interface/ias.mjs']); gravar(path.join(prog.raiz, 'projetos', 'boas-vindas.json'), { visto: true }); });
  tela = await abrirTela(prog);
});
after(async () => { await tela?.nav.close(); await prog?.fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

test('atualização feita pela versão antiga sem saber como os arquivos vieram: a tela não diz "mudanças suas" nem oferece a IA', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length, x = await abrirAtualizacoes('3.0.1');
  assert.match(x.aviso, /^2 arquivos do programa estavam diferentes do esperado \(README\.md, interface\/ias\.mjs\), e não deu para conferir se foi você que mudou\./);
  assert.ok(x.aviso.includes('ficou guardada em projetos/atualizacao-' + VERSAO + '-301.'), x.aviso); assert.doesNotMatch(x.aviso, /mudanças suas|sua ficou/);
  assert.equal(x.botao, false, 'o botão da IA apareceu'); assert.equal(x.modelo, false, 'o seletor de modelo apareceu');
  // nem pela rota: a IA não é chamada
  const r = await pedir('/api/atualizacao/mesclar', { modelo: '' }); assert.equal(r.status, 400, JSON.stringify(r.d)); assert.equal(r.d.erro, 'Não há mudanças para trazer de volta.');
  await espera(600); assert.equal(pedidoIA(), null, 'a IA foi chamada');
  assert.equal(lerJson(atu, 'ultima.json').incerto, true); semErros(antes);
});

test('o programa não sabe (anotado pela atualização): diz onde guardou a cópia, sem "mudanças suas" e sem o botão', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length, pasta = registrar('3.0.2', ['motor/visuais.mjs'], true), x = await abrirAtualizacoes('3.0.2');
  assert.equal(x.aviso, `1 arquivo do programa estava diferente do esperado (motor/visuais.mjs), e não deu para conferir se foi você que mudou. A versão nova está instalada, e a cópia de como ele estava ficou guardada em ${pasta}. Se você não mudou nada no programa, não precisa fazer nada.`);
  assert.equal(x.botao, false); assert.equal(x.modelo, false);
  assert.equal((await pedir('/api/atualizacao/mesclar', { modelo: '' })).status, 400); await espera(600); assert.equal(pedidoIA(), null, 'a IA foi chamada'); semErros(antes);
});

test('quem não mexeu em nada: nenhum aviso e nenhum botão', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length; registrar('3.0.3', [], false);
  assert.deepEqual(await abrirAtualizacoes('3.0.3'), { aviso: '', botao: false, modelo: false });
  assert.doesNotMatch(await tela.pag.innerText('#tela-atualizacao'), /mudanças|não deu para conferir/); semErros(antes); // innerText = só o que aparece
});

test('quem mexeu de verdade: o aviso, o botão e o pedido à IA continuam', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length, pasta = registrar('3.0.4', ['motor/visuais.mjs'], false), x = await abrirAtualizacoes('3.0.4');
  assert.equal(x.aviso, `1 arquivo tinha mudanças suas (motor/visuais.mjs). A versão nova está instalada; a sua ficou guardada em ${pasta}.`);
  assert.equal(x.botao, true); assert.equal(x.modelo, true);
  await tela.pag.click('#at-mesclar');
  for (let i = 0; i < 100 && pedidoIA() === null; i++) await espera(100);
  if (pedidoIA() === null) assert.fail('a IA não foi chamada: ' + JSON.stringify((await api(prog, '/api/atualizacao')).d.mescla) + ' ' + JSON.stringify(await tela.pag.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.innerText))));
  assert.match(pedidoIA(), /tinham mudanças feitas NESTE computador/); assert.ok(pedidoIA().includes('motor\\visuais.mjs'), pedidoIA());
  for (let i = 0; i < 100 && ['editando', 'na-fila'].includes((await api(prog, '/api/atualizacao')).d.mescla?.estado?.status); i++) await espera(100); // a IA de mentira terminou
  semErros(antes);
});

test('antes de atualizar: o aviso só diz que o arquivo foi mudado neste computador quando o programa sabe', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length;
  const preparar = async (incerto) => {
    gravar(path.join(atu, 'preparada.json'), { de: VERSAO, para: '99.0.' + (incerto ? 1 : 2), rotulo: '99.0.' + (incerto ? 1 : 2), origem: 'arquivo', novoDir: path.join(atu, 'novo'), raiz: prog.raiz, em: new Date().toISOString(), novidades: [], data: null, sha: null, tag: null,
      resumo: { adicionar: 0, trocar: 3, apagar: 0, iguais: 9 }, conflitos: ['README.md', 'motor/visuais.mjs'], incerto, dependencias: false });
    await tela.pag.evaluate(() => { irPara('inicio'); irPara('atualizacao'); });
    await tela.pag.waitForFunction((v) => document.querySelector('#at-nova-v')?.textContent === v, '99.0.' + (incerto ? 1 : 2));
    return tela.pag.textContent('#at-conflitos');
  };
  const naoSabe = await preparar(true);
  assert.equal(naoSabe, '⚠ 2 arquivos do programa estão diferentes do esperado, e não deu para conferir se foi você que mudou. A versão nova entra e a cópia de como eles estão fica guardada na pasta projetos.');
  assert.match(await preparar(false), /^⚠ 2 arquivos do programa foram mudados neste computador \(em geral, estilos que você criou\)\. A versão nova entra e a sua fica guardada; depois é só pedir ao .+ para trazer suas mudanças de volta\.$/);
  assert.equal((await pedir('/api/atualizacao/descartar', {})).status, 200); semErros(antes);
});

test('"Tenho o arquivo .zip" com o .zip do código: o programa confere como os arquivos vieram antes de avisar', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome neste computador');
  const antes = tela.erros.length, zip = git('archive', '--format=zip', '--prefix=kaiten-studio-99.0.0/', 'HEAD').toString('base64');
  // nada foi mexido: o servidor.mjs instalado é igual ao da etiqueta da versão instalada
  const r = await tela.pag.evaluate(async (b64) => {
    const x = await fetch('/api/atualizacao/zip', { method: 'PUT', headers: { 'X-Kaiten-Sessao': document.querySelector('meta[name="kaiten-sessao"]').content }, body: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) });
    return { status: x.status, d: await x.json().catch(() => ({})) };
  }, zip);
  assert.equal(r.status, 200, JSON.stringify(r.d)); assert.equal(r.d.preparada.para, '99.0.0'); assert.deepEqual(r.d.preparada.conflitos, []);
  await tela.pag.evaluate(() => { irPara('inicio'); irPara('atualizacao'); });
  await tela.pag.waitForFunction(() => document.querySelector('#at-nova-v')?.textContent === '99.0.0');
  assert.equal(await tela.pag.evaluate(() => document.querySelector('#at-conflitos').getClientRects().length), 0, 'o aviso de arquivos mudados apareceu');
  assert.equal((await pedir('/api/atualizacao/descartar', {})).status, 200); semErros(antes);
});

test('registro antigo que comparou só com os últimos commits: ao abrir, o programa pergunta ao GitHub e devolve o aviso e o botão a quem mexeu de verdade', async () => {
  // outro programa, aberto logo depois de uma atualização feita pela versão antiga numa pasta baixada como .zip: ela guardou um arquivo
  // que a pessoa tinha mudado mesmo (o GitHub de mentira nunca teve esse conteúdo)
  let ultima;
  const outro = await abrirComFalsos((appdata) => {
    const raiz = path.join(path.dirname(appdata), 'Kaiten Studio'), pasta = `projetos/atualizacao-${VERSAO}`, la = path.join(appdata, 'Kaiten Studio', 'atualizacao'); ultima = path.join(la, 'ultima.json');
    fs.mkdirSync(path.join(raiz, pasta, 'seu', 'motor'), { recursive: true }); fs.writeFileSync(path.join(raiz, pasta, 'seu', 'motor', 'visuais.mjs'), '// estilo criado pela pessoa');
    gravar(path.join(la, 'base-github.json'), { raiz, sha: null, exata: false, em: '2026-01-02T09:59:00.000Z', arquivos: { 'motor/visuais.mjs': ['0'] } });
    gravar(ultima, { de: '3.0.9', para: VERSAO, em: '2026-01-02T10:00:00.000Z', conflitos: ['motor/visuais.mjs'], pastaMescla: pasta, voltar: { modo: 'zip', raiz, sha: null, backup: path.join(la, 'backup-nenhum') } });
  });
  try {
    for (let i = 0; i < 50 && lerJson(ultima).conferir !== false; i++) await espera(200);
    const u = lerJson(ultima); assert.equal(u.conferir, false, 'o programa abriu e não perguntou ao GitHub: ' + outro.saida()); assert.equal(u.incerto, false);
    const d = await api(outro, '/api/atualizacao'); assert.equal(d.d?.mescla?.incerto, false, JSON.stringify(d).slice(0, 300));
  } finally { await outro.fechar(); }
});
