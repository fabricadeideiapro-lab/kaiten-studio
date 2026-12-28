// Codex no Windows: o modo agente liga o MXC (sem ele o "codex exec" recusa todo comando) e "tudo recusado" vira erro claro na tela
import test from 'node:test';
import assert from 'node:assert/strict';
const { adaptador } = await import('../ias.mjs');
const C = adaptador('codex');
const comando = (status, exit_code) => ({ type: 'item.completed', item: { type: 'command_execution', command: 'node x', status, exit_code } });
const ler = (...linhas) => { const s = {}; return { s, ev: linhas.flatMap((l) => C.ler(l, s)) }; };

test('agente no Windows liga o MXC e continua preso à pasta', () => {
  const a = C.args('agente', {});
  assert.equal(a.includes('features.prefer_mxc=true'), process.platform === 'win32');
  assert.equal(a[a.indexOf('--sandbox') + 1], 'workspace-write');
  assert.ok(!a.some((x) => /danger|bypass/.test(x)));
});
test('todos os comandos recusados = falha com explicação', () => {
  const { s } = ler(comando('failed', null), { type: 'turn.completed' });
  assert.match(C.problemaNoFim(s, ''), /não conseguiu rodar nenhum comando/);
  assert.match(C.problemaNoFim({}, 'Rejected("`node x` rejected: blocked by policy")'), /não conseguiu rodar nenhum comando/); // Codex antigo: só no stderr
  assert.equal(C.problemaNoFim({}, ''), '');
});
test('um recusado e outro que rodou (mesmo com erro) não é bloqueio', () => {
  const { s } = ler(comando('failed', null), comando('failed', 1), { type: 'turn.completed' });
  assert.equal(C.problemaNoFim(s, 'approval request failed'), '');
});
