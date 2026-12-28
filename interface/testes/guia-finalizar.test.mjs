// guia.mjs (só as instruções que o vídeo precisa), finalizar.mjs (gerar + medir + folhas + .bat) e a chamada enxuta do Claude
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ } from '../../motor/premium.mjs';
import { ESTILOS } from '../../motor/visuais.mjs';
import { camposAnimado, guiaCena, guiaEstilo } from '../../motor/guia.mjs';
import { criarAtalho, passoDaFolha, scriptDe, semProgresso } from '../../motor/finalizar.mjs';

const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), 'utf8');
const node = (args, env = {}) => spawnSync(process.execPath, args, { cwd: RAIZ, encoding: 'utf8', windowsHide: true, env: { ...process.env, ...env } });

test('todo tipo de cena do motor tem os campos no guia (cena nova = documentar no topo do animado.mjs)', () => {
  const lista = ler('motor', 'animado.mjs').match(/const TIPOS = \[([\s\S]*?)\];/)[1].replace(/\/\/.*$/gm, '');
  const tipos = [...lista.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).filter((t) => t !== 'blocos'), campos = camposAnimado();
  assert.ok(tipos.length > 30);
  for (const t of tipos) assert.ok((guiaCena(t, campos) || '').length > 80, `a cena "${t}" não sai no guia.mjs`);
  assert.match(guiaCena('lista', campos), /marcador/);
  assert.match(guiaCena('ilha', campos), /VENDAS[\s\S]*MARKETING/); // o mesmo tipo documentado em dois blocos
  assert.doesNotMatch(guiaCena('lista', campos), /personagens/);    // só o que é da cena
  assert.match(campos.geral.join('\n'), /motionBlur/);
});

test('cada estilo tem o próprio guia, e ele não traz as regras dos outros', () => {
  for (const id of Object.keys(ESTILOS)) {
    const g = guiaEstilo(id); assert.ok(g.length > 300, `guia do "${id}" vazio`);
    if (!ESTILOS[id].pacote) assert.match(g, new RegExp('`' + id + '`'));
  }
  if (ESTILOS.quiz) assert.doesNotMatch(guiaEstilo('quiz'), /marca-texto|synthwave|ESTILO CADERNO/);
  assert.match(guiaEstilo('livre'), /"estilo": "padrao"/);
  assert.equal(guiaEstilo('nao-existe'), null);
});

test('os arquivos citados em "Junto com este" existem', () => {
  for (const dir of [path.join(RAIZ, '.claude/skills/video-animado/estilos'), path.join(RAIZ, 'premium/docs/estilos')]) if (fs.existsSync(dir))
    for (const f of fs.readdirSync(dir)) for (const x of (fs.readFileSync(path.join(dir, f), 'utf8').match(/^> Junto com este: (.+)$/m)?.[1] || '').split(',').map((s) => s.trim()).filter(Boolean))
      assert.ok(fs.existsSync(path.join(dir, x)), `${f} cita ${x}`);
});

test('guia pelo terminal: sem o kit funciona e nome errado mostra as opções', () => {
  const ok = node(['motor/guia.mjs', '--estilo', 'padrao', '--cena', 'lista'], { KAITEN_SEM_PREMIUM: '1' });
  assert.equal(ok.status, 0); assert.match(ok.stdout, /marcador/);
  const ruim = node(['motor/guia.mjs', '--cena', 'naoexiste']); assert.equal(ruim.status, 1); assert.match(ruim.stdout, /titulo, texto, lista/);
  assert.match(node(['motor/guia.mjs', '--campos', 'editar']).stdout, /carimbos/);
});

test('finalizar: script certo por tipo, passo da folha e atalho .bat com CRLF', () => {
  assert.deepEqual(['animado', 'tutorial', 'cortes', 'carrossel', undefined].map((tipo) => scriptDe({ tipo })), ['animado.mjs', 'tutorial.mjs', 'cortes.mjs', 'carrossel.mjs', 'editar.mjs']);
  assert.equal(passoDaFolha(40), 0.75); assert.equal(passoDaFolha(90), 0.75); assert.ok(840 / passoDaFolha(840) <= 121 && 840 / passoDaFolha(840) > 100);
  const id = `video-teste-atalho-${process.pid}`, P = path.join(RAIZ, 'projetos', id); fs.mkdirSync(P, { recursive: true });
  try {
    assert.equal(criarAtalho(P, { tipo: 'cortes' }), `Editar video do ${id.slice(6)}.bat`);
    const t = fs.readFileSync(path.join(P, `Editar video do ${id.slice(6)}.bat`), 'utf8');
    assert.equal(t.replace(/\r\n/g, '').includes('\n'), false); assert.match(t, /cd \/d "%~dp0\.\.\\\.\."\r\n/);
    assert.ok(t.includes(`node motor\\cortes.mjs --pasta "${id}"`) && t.includes(`projetos\\${id}\\cortes"`));
    assert.equal(criarAtalho(P, { tipo: 'cortes' }), null); // já tem: não troca
  } finally { fs.rmSync(P, { recursive: true, force: true }); }
});

test('finalizar: erro do render chega em quem chamou (código 1 e o motivo)', () => {
  const id = `video-teste-erro-${process.pid}`, P = path.join(RAIZ, 'projetos', id); fs.mkdirSync(P, { recursive: true });
  try {
    fs.writeFileSync(path.join(P, 'edicao.json'), JSON.stringify({ tipo: 'animado', cenas: [{ tipo: 'naoexiste', txt: 'x' }] }));
    const r = node(['motor/finalizar.mjs', '--pasta', id]); assert.equal(r.status, 1); assert.match(r.stdout, /naoexiste/); assert.doesNotMatch(r.stdout, /== MEDIDO/);
  } finally { fs.rmSync(P, { recursive: true, force: true }); }
});

test('finalizar: a saída resumida tira só o progresso, nunca um aviso', () => {
  const fica = ['Aviso: cena 3 (final): ícone "x" não existe', 'Vídeo 720x1280 em saída 1920x1080: vai com fundo borrado', '18:00:01 Aviso: a cena 5 passa do fim do vídeo', 'Pronto: x.mp4'];
  assert.deepEqual(semProgresso(['18:00:01 1/3 Desenhando 9 de 9 pedaços de 5 s (4 em paralelo)', fica[0], '18:00:02    pedaço 3/9 pronto (3/9, 4 s, faltam ~8 s)', '', fica[1], '18:00:03    codificado com h264_nvenc', fica[2], 'Gravando com h264_nvenc ...', fica[3]]), fica);
});
