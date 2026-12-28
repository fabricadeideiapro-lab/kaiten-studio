// Todo .bat em CRLF: com LF o cmd do Windows pula e corta comandos. Vale para o arquivo, para o que está no git e para o .zip do GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ } from './apoio.mjs';

const git = (...a) => spawnSync('git', a, { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 });
const temGit = fs.existsSync(path.join(RAIZ, '.git')) && git('--version').status === 0;
const bats = temGit ? git('ls-files', '-z', '--', '*.bat').stdout.toString().split('\0').filter(Boolean) : ['Abrir Kaiten Studio.bat', 'Atualizar Kaiten Studio.bat', 'Instalar Kaiten Studio.bat'];
/** linhas que terminam sem CR (0 = tudo em CRLF) */
const soLF = (b) => { let n = 0; for (let i = 0; i < b.length; i++) if (b[i] === 10 && b[i - 1] !== 13) n++; return n; };

test('os .bat da pasta estão em CRLF', () => {
  assert.ok(bats.length >= 3);
  for (const f of bats) { const b = fs.readFileSync(path.join(RAIZ, f)); assert.ok(b.includes(10), f); assert.equal(soLF(b), 0, `${f}: linhas em LF`); }
});
test('os .bat gravados no git estão em CRLF e o .gitattributes não deixa mudar', { skip: !temGit && 'pasta sem git' }, () => {
  for (const f of bats) {
    assert.equal(soLF(git('show', `:${f}`).stdout), 0, `${f}: gravado no git em LF`);
    assert.match(git('check-attr', 'text', '--', f).stdout.toString(), /: text: unset/, `${f}: falta a regra do .gitattributes`);
  }
});
test('os .bat saem em CRLF no .zip que o GitHub monta (git archive)', { skip: !temGit && 'pasta sem git' }, () => {
  const arvore = git('write-tree').stdout.toString().trim();
  for (const f of bats) {
    const tar = git('archive', '--format=tar', arvore, '--', f).stdout; // cabeçalhos de 512 bytes; o arquivo é a entrada do tipo "0"
    let p = 0; while (p < tar.length && String.fromCharCode(tar[p + 156]) !== '0') p += 512 + Math.ceil(parseInt(tar.subarray(p + 124, p + 135).toString(), 8) / 512) * 512;
    const tam = parseInt(tar.subarray(p + 124, p + 135).toString(), 8), b = tar.subarray(p + 512, p + 512 + tam);
    assert.ok(b.includes(10), f); assert.equal(soLF(b), 0, `${f}: LF no .zip`);
  }
});
