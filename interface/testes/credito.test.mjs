// A AGPL-3.0 pede: citar o programa de onde este veio, dizer que é uma versão modificada e a data da modificação.
// O nome fica num lugar só, licencas/TERCEIROS.txt (decisão do dono); a página e a tela dizem que é versão modificada e apontam para lá.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './apoio.mjs';

const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const NOME = /volktra|o-dev-oculto|discord\.gg/i;
const data = (t) => t.match(/vers[aã]o modificada em (\d\d\/\d\d\/\d{4})/i)?.[1];

test('o crédito do código de origem está em licencas/TERCEIROS.txt, com endereço, licença e data da modificação', () => {
  const t = ler('licencas', 'TERCEIROS.txt').split(/\r?\n\r?\n/).find((b) => b.includes('CODIGO DE ORIGEM')) || '';
  for (const x of ['https://github.com/o-dev-oculto/volktra-editor', 'de o-dev-oculto', 'AGPL-3.0']) assert.ok(t.includes(x), `falta "${x}"`);
  assert.ok(data(t), 'falta a data');
});

test('README e tela Atualizações dizem que é versão modificada, com a mesma data, e apontam para os créditos sem citar nomes', () => {
  const certo = data(ler('licencas', 'TERCEIROS.txt'));
  for (const [onde, t] of Object.entries({ README: ler('README.md'), tela: ler('interface', 'publico', 'index.html') })) {
    assert.equal(data(t), certo, `${onde}: data da modificação`);
    assert.match(t, /cr[eé]ditos[^\n]*TERCEIROS\.txt/, `${onde}: falta apontar para os créditos`);
    assert.doesNotMatch(t, NOME, `${onde}: cita outro autor`);
  }
});
