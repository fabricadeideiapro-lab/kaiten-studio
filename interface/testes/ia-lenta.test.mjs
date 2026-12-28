// Assistente de IA que demora para responder (computador cheio, antivírus) não pode travar o programa: a tela abre e responde enquanto espera.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirPrograma, api, espera } from './apoio.mjs';

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-lenta-')), bin = path.join(T, 'bin'), casa = path.join(T, 'casa');
let prog;
before(async () => {
  for (const d of [bin, casa]) fs.mkdirSync(d, { recursive: true });
  const js = path.join(bin, 'falso.mjs'); // 1,5 s em cada pergunta
  fs.writeFileSync(js, `const a = process.argv.slice(2); setTimeout(() => console.log(a[0] === '--version' ? '9.9.9' : a.includes('--help') ? '--effort --settings auth' : '{"loggedIn":true}'), 1500);`);
  for (const c of ['claude', 'codex', 'agy', 'gemini']) {
    fs.writeFileSync(path.join(bin, c + '.cmd'), `@"${process.execPath}" "${js}" %*\r\n`);
    fs.writeFileSync(path.join(bin, c), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`, { mode: 0o755 });
  }
  const novo = { PATH: bin + path.delimiter + process.env.PATH, USERPROFILE: casa, HOME: casa }, antes = Object.fromEntries(Object.keys(novo).map((k) => [k, process.env[k]]));
  Object.assign(process.env, novo);
  try { prog = await abrirPrograma(); } finally { for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
after(async () => { await prog?.fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

for (const [nome, pedir] of [['ao abrir', () => api(prog, '/api/claude')], ['ao trocar de IA', () => api(prog, '/api/claude/escolha', { ia: 'antigravity' })], ['no mostrador de uso', () => api(prog, '/api/ia/uso')]])
  test(`IA lenta não trava o resto do programa: ${nome}`, async () => {
    let fim = false, pior = 0;
    const p = pedir().finally(() => { fim = true; });
    await espera(50);
    while (!fim) { const t = Date.now(); await (await fetch(prog.url + '/api/info')).arrayBuffer(); pior = Math.max(pior, Date.now() - t); await espera(50); }
    const { d } = await p;
    assert.ok(pior < 1000, `o programa ficou ${pior} ms sem responder`);
    if (d.ias) { assert.equal(d.instalado, true); assert.equal(d.conectado, true); assert.equal(d.versao, '9.9.9'); assert.equal(d.esforcoSuportado, true); }
  });
