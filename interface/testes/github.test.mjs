// Os testes automáticos do GitHub: rodam mesmo todos os arquivos de teste, no Windows, só com leitura e com ações fixadas por commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, lerJson } from './apoio.mjs';

test('npm test acha todos os arquivos de teste', () => {
  const alvos = lerJson(RAIZ, 'package.json').scripts.test.replace(/^node --test /, '').split(' ').map((x) => x.replace(/"/g, ''));
  // pasta solta não serve: o Node 22 em diante tenta abrir a pasta como se fosse um programa e nenhum teste roda
  for (const a of alvos) assert.match(a, /\/\*\.test\.mjs$/, a);
  const pastas = ['interface', 'motor'].flatMap((p) => fs.readdirSync(path.join(RAIZ, p), { recursive: true }).map((f) => `${p}/${f.split(path.sep).join('/')}`)).filter((f) => f.endsWith('.test.mjs')).map((f) => path.posix.dirname(f));
  assert.deepEqual([...new Set(pastas)].sort(), alvos.map((a) => path.posix.dirname(a)).sort());
});
test('o workflow roda npm test no Windows a cada mudança, só com leitura e com ações fixadas por commit', () => {
  const y = fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'testes.yml'), 'utf8').replace(/\r\n/g, '\n'); // no Windows o git entrega em CRLF
  assert.match(y, /^on:\n  push:\n  pull_request:\n/m); assert.match(y, /runs-on: windows-latest/); assert.match(y, /run: npm test\b/);
  assert.match(y, /^permissions:\n  contents: read\n\n/m); assert.equal(y.match(/permissions:/g).length, 1); assert.doesNotMatch(y, /secrets\.|: write|pull_request_target|continue-on-error/);
  const usos = [...y.matchAll(/uses: (\S+)/g)].map((m) => m[1]); assert.ok(usos.length);
  for (const u of usos) assert.match(u, /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
});
