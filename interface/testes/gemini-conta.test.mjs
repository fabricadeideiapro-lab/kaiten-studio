// Gemini CLI com conta Google pessoal: o Google desligou em 18/06/2026. A tela avisa quem escolhe, e o erro do programa sai traduzido.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirPrograma, abrirTela, api, espera, gravar } from './apoio.mjs';
import { traduzirErroIA } from '../ias.mjs';

const MENSAGEM = 'This client is no longer supported for Gemini Code Assist for individuals. To continue using Gemini, please migrate to the Antigravity suite of products.';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-gemini-')), bin = path.join(T, 'bin'), casa = path.join(T, 'casa'), cfg = path.join(casa, '.gemini');
let prog;
before(async () => {
  for (const d of [bin, cfg]) fs.mkdirSync(d, { recursive: true });
  const js = path.join(bin, 'falso.mjs'); // responde como o Gemini CLI de verdade respondeu
  fs.writeFileSync(js, `const a = process.argv.slice(2); if (a[0] === '--version') console.log('0.74.1'); else if (a.includes('--help')) console.log('--admin-policy --skip-trust'); else { console.error('Error authenticating: ' + ${JSON.stringify(MENSAGEM)}); process.exitCode = 1; }`);
  fs.writeFileSync(path.join(bin, 'gemini.cmd'), `@"${process.execPath}" "${js}" %*\r\n`);
  fs.writeFileSync(path.join(bin, 'gemini'), `#!/bin/sh\nexec "${process.execPath}" "${js}" "$@"\n`, { mode: 0o755 });
  gravar(path.join(cfg, 'oauth_creds.json'), {});
  const novo = { PATH: bin + path.delimiter + process.env.PATH, USERPROFILE: casa, HOME: casa, GEMINI_API_KEY: '' }, antes = Object.fromEntries(Object.keys(novo).map((k) => [k, process.env[k]]));
  Object.assign(process.env, novo);
  try { prog = await abrirPrograma(); } finally { for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
after(async () => { await prog?.fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
const cartao = async () => (await api(prog, '/api/ias')).d.ias.find((x) => x.id === 'gemini');

test('a mensagem do Gemini CLI sai em português e manda para o Antigravity', () => {
  const t = traduzirErroIA('gemini', 'Error authenticating: ' + MENSAGEM);
  assert.match(t, /conta Google pessoal/); assert.match(t, /Antigravity/); assert.doesNotMatch(t, /no longer|Entrar na conta/);
});
test('quem escolhe o Gemini com conta pessoal vê o aviso, no menu e em Assistentes de IA', async (t) => {
  const { d } = await api(prog, '/api/claude/escolha', { ia: 'gemini' });
  assert.equal(d.aviso, traduzirErroIA('gemini', MENSAGEM)); assert.equal((await cartao()).aviso, d.aviso);
  const tela = await abrirTela(prog); if (!tela) return t.skip('sem Edge/Chrome');
  try {
    await tela.pag.evaluate(() => irPara('ias')); await tela.pag.waitForSelector('#tela-ias [data-ia="gemini"]');
    assert.match(await tela.pag.locator('#tela-ias [data-ia="gemini"]').innerText(), /conta Google pessoal[\s\S]*Antigravity/);
    assert.ok((await tela.pag.locator('.aviso-ia').allTextContents()).some((x) => /conta Google pessoal/.test(x)));
    assert.deepEqual(tela.erros, []);
  } finally { await tela.nav.close(); }
});
test('o botão Testar mostra o motivo traduzido', async () => {
  const sessao = (await (await fetch(prog.url)).text()).match(/name="kaiten-sessao" content="([^"]+)"/)[1];
  const r = await fetch(prog.url + '/api/ias/testar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kaiten-Sessao': sessao }, body: '{"ia":"gemini"}' }); assert.equal(r.status, 200);
  let c; for (let i = 0; i < 100 && (c = await cartao()).tarefa?.estado !== 'erro'; i++) await espera(100);
  assert.match(c.tarefa?.texto || '', /conta Google pessoal/);
});
test('com chave da API em uso não há aviso', async () => {
  gravar(path.join(cfg, 'settings.json'), { security: { auth: { selectedType: 'gemini-api-key' } } });
  assert.equal((await api(prog, '/api/claude/escolha', { ia: 'gemini' })).d.aviso, '');
});
