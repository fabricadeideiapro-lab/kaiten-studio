// O que sai do computador: a tela não busca nada fora ao abrir, e diz o que vai para a IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, abrirPrograma } from './apoio.mjs';
const PUBLICO = path.join(RAIZ, 'interface', 'publico'), ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');

test('a tela não carrega fonte, estilo nem script de outro endereço', () => {
  const html = ler('interface', 'publico', 'index.html');
  assert.deepEqual(html.match(/<(?:link|script)\b[^>]*(?:href|src)="(?:https?:)?\/\/[^>]*>/g) || [], []);
  for (const f of fs.readdirSync(PUBLICO).filter((n) => n.endsWith('.css'))) assert.doesNotMatch(ler('interface', 'publico', f), /(?:url\(|@import\s+)["']?(?:https?:)?\/\//, f);
});
test('as fontes da tela vêm com o programa, com a licença', async () => {
  const css = ler('interface', 'publico', 'fontes.css'), arquivos = [...css.matchAll(/url\(\/([^)]+\.woff2)\)/g)].map((m) => m[1]);
  assert.match(ler('interface', 'publico', 'index.html'), /<link rel="stylesheet" href="\/fontes\.css">/);
  for (const f of ['Instrument Serif', 'JetBrains Mono', 'Plus Jakarta Sans']) assert.ok(css.includes(`'${f}'`), f);
  for (const l of ['instrument-serif-400i', 'jetbrains-mono', 'plus-jakarta-sans']) assert.match(ler('licencas', 'fontes', l + '.txt'), /SIL Open Font License/i);
  const prog = await abrirPrograma();
  try { for (const f of arquivos) { const r = await fetch(`${prog.url}/${f}`); assert.equal(r.status, 200, f); assert.equal(r.headers.get('content-type'), 'font/woff2'); assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 4).toString(), 'wOF2', f); } } finally { await prog.fechar(); }
  assert.ok(arquivos.length >= 8);
});
test('onde se escolhe a IA, a tela diz o que ela recebe', () => {
  const ias = ler('interface', 'publico', 'index.html').match(/<section class="tela" id="tela-ias">[\s\S]*?<\/section>/)[0];
  for (const t of [ias, ler('interface', 'publico', 'programa.js').match(/Bem-vindo ao[\s\S]*?ci-grade/)[0]]) { assert.match(t, /recebe/); assert.match(t, /fala/); assert.match(t, /imagens/); }
});
test('o README não promete que nada sai do computador', () => {
  const t = ler('README.md'); assert.doesNotMatch(t, /não saem do seu PC|\*\*inteiro no seu computador\*\*/);
  const p = t.match(/## Privacidade e segurança[\s\S]*?\n---/)[0]; for (const x of [/transcrição/, /imagens/, /GitHub/, /Google Fonts/]) assert.match(p, x);
});
