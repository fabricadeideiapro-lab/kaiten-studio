// A AGPL-3.0 pede: citar o programa de onde este veio, dizer que é uma versão modificada e a data da modificação.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './apoio.mjs';

const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const credito = (t) => t.match(/[^\n]*baseado no[^\n]*VolktraEditor[^\n]*/i)?.[0] || '';

test('README e tela Atualizações citam o VolktraEditor, com endereço, licença e a mesma data da modificação', () => {
  const lugares = { README: credito(ler('README.md')), tela: credito(ler('interface', 'publico', 'index.html')) }, datas = [];
  for (const [onde, t] of Object.entries(lugares)) {
    for (const x of ['https://github.com/o-dev-oculto/volktra-editor', 'de o-dev-oculto', 'AGPL-3.0', 'modificada']) assert.ok(t.includes(x), `${onde}: falta "${x}"`);
    datas.push(t.match(/\d\d\/\d\d\/\d{4}/)?.[0]); assert.ok(datas.at(-1), `${onde}: falta a data`);
  }
  assert.equal(datas[0], datas[1]);
});
