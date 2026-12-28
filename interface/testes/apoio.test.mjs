// O próprio apoio dos testes: um pedido feito depois de o teste congelar (spawnSync de vídeo) tem que chegar ao programa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { abrirPrograma, api } from './apoio.mjs';

test('depois de congelar mais que o programa espera, o pedido usa uma conexão nova', async () => {
  const prog = await abrirPrograma();
  try {
    assert.equal((await api(prog, '/api/info')).status, 200);
    // O programa fecha a conexão parada depois de uns 6 s. A espera começa logo depois de uma leitura de disco, como no teste das imagens:
    // nessa hora o Node manda o próximo pedido antes de olhar a rede, e uma conexão guardada já estaria morta ("fetch failed").
    await fs.promises.stat(prog.raiz);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 7000);
    const r = await api(prog, '/api/projetos/nao-existe/editor/aplicar', { cortar: [[1, 2]] });
    assert.equal(r.status, 404); assert.match(r.d.erro, /ainda não foi editado/);
  } finally { await prog.fechar(); }
});
