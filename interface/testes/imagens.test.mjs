// Imagens de apoio em vídeo editado: vão pelo formulário, o motor põe no tempo e no lugar certos e o corte do Editor anda com elas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { abrirPrograma, abrirTela, api, espera, ffmpeg, gravar, lerJson, projetoDoEditor, RAIZ, video } from './apoio.mjs';
import { faixaLivre } from '../../motor/imagens.mjs';

const sharp = createRequire(path.join(RAIZ, 'package.json'))('sharp');
let prog, tela;
before(async () => { prog = await abrirPrograma(); tela = await abrirTela(prog); });
after(async () => { await tela?.nav.close(); await prog?.fechar(); });
const P = (id) => path.join(prog.projetos, 'video-' + id);
const cor = (arq, w, h, c, alfa = 1) => { fs.mkdirSync(path.dirname(arq), { recursive: true }); return sharp({ create: { width: w, height: h, channels: 4, background: { ...c, alpha: alfa } } }).toFile(arq); };
/** cor média de um quadradinho do vídeo pronto (frações da tela) */
function ponto(arq, t, x, y) {
  const r = spawnSync(ffmpeg, ['-loglevel', 'error', '-ss', String(t), '-i', arq, '-frames:v', '1', '-vf', `scale=in_color_matrix=bt709,format=rgb24,crop=8:8:iw*${x}:ih*${y},scale=1:1:flags=area`, '-f', 'rawvideo', '-'], { windowsHide: true });
  return [...r.stdout.subarray(0, 3)];
}
const vermelho = ([r, g, b]) => r > 180 && g < 70 && b < 70, azul = ([r, g, b]) => b > 180 && r < 70 && g < 70;

test('a área livre desvia da legenda', () => {
  assert.deepEqual(faixaLivre({ W: 1080, H: 1920 }), [250, 1570]);
  const [a, b] = faixaLivre({ W: 1080, H: 1920, legY: 1440, legTam: 92 }); assert.ok(a === 250 && b < 1400);
  assert.ok(faixaLivre({ W: 1080, H: 1920, legY: 400, legTam: 92 })[0] > 440, 'legenda em cima: a imagem vai para baixo');
});

test('motor: cartão e tela cheia no tempo certo; foto de celular em pé; arquivo ruim só avisa', async () => {
  const p = P('imgs'); video(path.join(p, 'a.mp4'), { seg: 4 });
  await cor(path.join(p, 'materiais', 'vermelha.png'), 800, 800, { r: 230, g: 20, b: 20 });
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: { r: 20, g: 20, b: 230 } } }).withMetadata({ orientation: 6 }).jpeg().toFile(path.join(p, 'materiais', 'celular.jpg'));
  fs.writeFileSync(path.join(p, 'materiais', 'ruim.png'), 'não é imagem');
  gravar(path.join(p, 'edicao.json'), { video: 'a.mp4', zoomInicio: false, imagens: [{ arquivo: 'materiais/vermelha.png', t: 0.5, ate: 1.8 }, { arquivo: 'materiais/celular.jpg', t: 2.2, ate: 3.4, modo: 'cheia' },
    { arquivo: 'materiais/ruim.png', t: 1 }, { arquivo: '../../segredo.png', t: 1 }] });
  const r = spawnSync(process.execPath, ['motor/editar.mjs', '--pasta', 'video-imgs'], { cwd: prog.raiz, encoding: 'utf8', windowsHide: true, env: { ...process.env, KAITEN_SEM_PREMIUM: '1' } });
  assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-1500));
  assert.match(r.stdout, /ruim\.png\): não consegui ler/); assert.match(r.stdout, /segredo\.png\): não achei/);
  const v = path.join(p, 'video_editado.mp4'), meio = (250 + 1570) / 2 / 1920;
  assert.ok(!vermelho(ponto(v, 0.2, 0.5, meio)), 'antes da hora'); assert.ok(vermelho(ponto(v, 1.2, 0.5, meio)), 'cartão no meio da área livre');
  assert.ok(!vermelho(ponto(v, 1.2, 0.5, 0.05)), 'cartão não cobre a tela toda'); assert.ok(!vermelho(ponto(v, 2.05, 0.5, meio)), 'sai na hora');
  for (const [x, y] of [[0.02, 0.02], [0.97, 0.97]]) assert.ok(azul(ponto(v, 2.8, x, y)), 'foto em pé cobre a tela de ponta a ponta');
});

test('Editor: cortar um trecho leva junto as imagens', async () => {
  const p = projetoDoEditor(prog, 'corta', 4), cfg = lerJson(p, 'edicao.json'), img = (t, ate) => ({ arquivo: 'materiais/x.png', t, ate });
  gravar(path.join(p, 'edicao.json'), { ...cfg, imagens: [img(0.2, 0.8), img(1.2, 1.8), img(0.5, 1.5), img(3, 3.5)] });
  assert.equal((await api(prog, '/api/projetos/corta/editor/aplicar', { cortar: [[1, 2]] })).status, 200);
  const t = lerJson(p, 'edicao.json').imagens.map((m) => [m.t, m.ate]);
  for (let i = 0; i < 240 && (await api(prog, '/api/projetos/corta/editor/aplicar')).d.rodando; i++) await espera(250);
  assert.deepEqual(t, [[0.2, 0.8], [0.5, 1], [2, 2.5]]);
});

test('formulários Editar e Tutorial: anexar imagens, soltar na área dos vídeos e enviar', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, img = path.join(prog.raiz, 'print.png'), vid = video(path.join(prog.raiz, 'v.mp4'), { seg: 1 });
  await cor(img, 900, 600, { r: 10, g: 200, b: 10 });
  await pag.evaluate(() => irPara('novo')); await pag.fill('#n-titulo', 'Com imagens'); await pag.click('#n-formato [data-v="somente-video"]');
  await pag.setInputFiles('#n-soltar-video + input', vid); await pag.fill('#n-roteiro', 'mostra o print');
  assert.match(await pag.textContent('#tela-novo .mais-opcoes small'), /Imagens: nenhuma/);
  await pag.evaluate(() => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from([1, 2, 3])], 'solta.png', { type: 'image/png' })); document.querySelector('#n-soltar-video').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); });
  assert.ok(await pag.isVisible('#n-lista-material .arquivo'), 'abre as Mais opções e mostra a imagem');
  await pag.click('#n-lista-material .remover');
  await pag.setInputFiles('#n-soltar-material + input', img); await pag.waitForSelector('#n-lista-material .arq-meta:has-text("900×600")');
  await pag.click('#tela-novo .enviar'); await pag.waitForSelector('#tela-sucesso.ativa');
  const ped = lerJson(P('com-imagens'), 'pedido.json');
  assert.deepEqual([ped.materiais, ped.videos], [['materiais/print.png'], ['v.mp4']]); assert.ok(fs.statSync(path.join(P('com-imagens'), 'materiais', 'print.png')).size > 0);
  await pag.evaluate(() => { limparTudo(); irPara('tutorial'); }); assert.equal(await pag.$$eval('#n-lista-material .arquivo', (l) => l.length), 0, 'limpar tira as imagens');
  await pag.fill('#t-titulo', 'Tuto com imagem'); await pag.setInputFiles('#t-soltar-video + input', vid); await pag.click('#t-fala [data-v="nenhuma"]'); await pag.fill('#t-roteiro', 'x');
  await pag.setInputFiles('#t-soltar-material + input', img); await pag.click('#tela-tutorial .enviar'); await pag.waitForSelector('#tela-sucesso.ativa');
  assert.deepEqual(lerJson(P('tuto-com-imagem'), 'pedido.json').materiais, ['materiais/print.png']);
  assert.deepEqual(erros, []);
});
