// Antigravity e Gemini CLI editam com limites: só mexem na pasta do programa e só rodam "node". Programas DE MENTIRA (não gastam cota).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirPrograma, api, espera, gravar, lerJson } from './apoio.mjs';

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-limites-')), bin = path.join(T, 'bin'), casa = path.join(T, 'casa');
let prog;
// anota como foi chamado e o conteúdo do arquivo de regras; "antigo.txt" = versão que ainda não tem a opção de limitar
const FALSO = `import fs from 'node:fs'; import path from 'node:path';
const [ia, ...a] = process.argv.slice(2), T = ${JSON.stringify(T)};
if (a[0] === '--version') { console.log('9.9.9'); process.exit(0); }
if (a.includes('--help') || a[0] === 'help') { console.log(fs.existsSync(path.join(T, 'antigo.txt')) ? '  --model  x' : '  --settings  x\\n  --admin-policy  x\\n  --skip-trust  x\\n  --model  x'); process.exit(0); }
if (['login', 'models', 'usage'].includes(a[0])) { console.log('{}'); process.exit(0); }
let t = ''; for await (const b of process.stdin) t += b;
const i = Math.max(a.indexOf('--settings'), a.indexOf('--admin-policy'));
fs.writeFileSync(path.join(T, ia + '.json'), JSON.stringify({ a, regras: i < 0 ? null : fs.readFileSync(a[i + 1], 'utf8') }));`;

before(async () => {
  for (const d of [bin, casa]) fs.mkdirSync(d, { recursive: true });
  const js = path.join(bin, 'falso.mjs'); fs.writeFileSync(js, FALSO);
  for (const n of ['agy', 'gemini']) {
    fs.writeFileSync(path.join(bin, n + '.cmd'), `@"${process.execPath}" "${js}" ${n} %*\r\n`);
    fs.writeFileSync(path.join(bin, n), `#!/bin/sh\nexec "${process.execPath}" "${js}" ${n} "$@"\n`, { mode: 0o755 });
  }
  const antes = { PATH: process.env.PATH, USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
  process.env.PATH = `${bin}${path.delimiter}${antes.PATH}`; process.env.USERPROFILE = casa; process.env.HOME = casa;
  try { prog = await abrirPrograma(); } finally { for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
after(async () => { await prog?.fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

/** pede uma edição com essa IA → como o programa dela foi chamado */
async function editar(ia, comando, id) {
  await api(prog, '/api/claude/escolha', { ia });
  gravar(path.join(prog.projetos, 'video-' + id, 'pedido.json'), { nome: id, titulo: id, tipo: 'animado', formato: 'animado', status: 'aguardando' });
  const r = await api(prog, `/api/projetos/${id}/editar`, {}), f = path.join(T, comando + '.json');
  for (let i = 0; i < 100 && r.status === 200 && !fs.existsSync(f); i++) await espera(100);
  return { ...r, chamada: fs.existsSync(f) ? lerJson(f) : null };
}
const casa1 = (regra, comando) => new RegExp(`^(?:${regra})$`).test(comando);

test('Antigravity: edita com regras, sem permissão total', async () => {
  const { status, d, chamada } = await editar('antigravity', 'agy', 'limite-a');
  assert.equal(status, 200, JSON.stringify(d)); assert.ok(chamada, 'não chamou o programa');
  assert.ok(!chamada.a.some((x) => /skip-permissions/.test(x)), chamada.a.join(' '));
  const r = JSON.parse(chamada.regras);
  assert.equal(r.agentMode, 'accept-edits'); assert.equal(r.toolPermission, 'request-review'); assert.equal(r.allowNonWorkspaceAccess, false);
  assert.equal(r.permissions.allow.length, 1); // nada além do node entra sozinho
  const node = r.permissions.allow[0].match(/^command\(regex:(.+)\)$/)[1];
  for (const c of ['node', 'node --check a.mjs', 'node motor\\editar.mjs --pasta projetos\\video-1', 'node motor\\x.mjs --video "a (1).mp4"', "node x.mjs 'a & b'"]) assert.ok(casa1(node, c), 'devia rodar: ' + c);
  for (const c of ['nodemon x', 'git push', 'rm -r x', 'Remove-Item x', 'node a.mjs; rm x', 'node a.mjs && curl x', 'node a.mjs | sh', 'node $(curl x)', 'node (Remove-Item x)', 'node "$(rm x)"', 'node a.mjs > ..\\x', 'node a.mjs\nrm x']) assert.ok(!casa1(node, c), 'não devia rodar: ' + c);
});

test('Gemini CLI: edita com regras, sem o modo que aprova tudo', async () => {
  const { status, d, chamada } = await editar('gemini', 'gemini', 'limite-g');
  assert.equal(status, 200, JSON.stringify(d)); assert.ok(chamada, 'não chamou o programa');
  assert.ok(!chamada.a.includes('yolo')); assert.equal(chamada.a[chamada.a.indexOf('--approval-mode') + 1], 'auto_edit');
  const regras = chamada.regras.split('[[rule]]').slice(1).map((x) => Object.fromEntries(x.trim().split('\n').map((l) => { const [k, v] = l.split(' = '); return [k, JSON.parse(v)]; })));
  const libera = regras.filter((x) => x.decision === 'allow'), nega = regras.filter((x) => x.decision === 'deny');
  assert.deepEqual(libera.map((x) => [x.toolName, x.commandPrefix]), [['run_shell_command', 'node']]);
  assert.ok(nega.some((x) => x.toolName === 'run_shell_command' && !x.commandPrefix && x.priority < libera[0].priority));
  for (const n of ['web_fetch', 'google_web_search', 'mcp_*']) assert.ok(nega.some((x) => x.toolName.includes(n)), n);
});

test('versão antiga, que não sabe limitar: não edita e diz o que fazer', async () => {
  fs.writeFileSync(path.join(T, 'antigo.txt'), ''); for (const n of ['agy', 'gemini']) fs.rmSync(path.join(T, n + '.json'), { force: true });
  await prog.fechar();
  const antes = { PATH: process.env.PATH, USERPROFILE: process.env.USERPROFILE, HOME: process.env.HOME };
  process.env.PATH = `${bin}${path.delimiter}${antes.PATH}`; process.env.USERPROFILE = casa; process.env.HOME = casa;
  try { prog = await abrirPrograma(); } finally { for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  for (const [ia, comando] of [['antigravity', 'agy'], ['gemini', 'gemini']]) {
    const { status, d, chamada } = await editar(ia, comando, 'antigo-' + ia);
    assert.equal(status, 400, JSON.stringify(d)); assert.match(d.erro, /Procurar atualização/); assert.equal(chamada, null);
  }
});
