// Criar ou ajustar estilo exige ler o motor: o "não leia o código do motor" vale só para montar vídeo (o Codex parava por causa dele)
import test from 'node:test';
import assert from 'node:assert/strict';
const { PREAMBULO_OUTRAS } = await import('../ias.mjs');
const { promptEstilo } = await import('../biblioteca.mjs');

test('recado às outras IAs: a proibição de ler o motor é só para montar vídeo', () => {
  const p = PREAMBULO_OUTRAS('Codex');
  assert.match(p, /para MONTAR UM VÍDEO, não leia/);
  assert.match(p, /Para CRIAR ou AJUSTAR um estilo[^\n]*pode ler/);
  assert.doesNotMatch(p, /\(não leia o código do motor\)/);
});
test('todo pedido de estilo libera a leitura do motor', () => {
  const casos = { importar: ['', { titulo: 'X' }], descricao: ['', { titulo: 'X', doPrompt: true }], variacao: ['', { titulo: 'X', baseDe: 'padrao' }], ajuste: ['mais rápido', { titulo: 'X' }] };
  for (const [nome, [ajuste, pedido]] of Object.entries(casos)) assert.match(promptEstilo('x', ajuste, false, { pedido }), /LER O CÓDIGO DO MOTOR FAZ PARTE DESTE TRABALHO/, nome);
});
