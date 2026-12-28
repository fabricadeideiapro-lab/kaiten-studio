// Banco de mídia: respostas dos bancos simuladas (sem internet); o download e a conversão são de verdade
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ffmpeg } from './apoio.mjs';

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-midia-'));
process.env.KAITEN_MIDIA_DADOS = path.join(pasta, 'dados');
const { buscar, baixar, AJUSTES } = await import('../../motor/midia.mjs');
AJUSTES.esperasWiki = [1, 1, 1];
const deVerdade = globalThis.fetch;
let respostas = []; // [trecho do endereço, corpo ou função]
globalThis.fetch = async (u) => {
  const url = String(u), r = respostas.find(([t]) => url.includes(t));
  if (!r) return new Response('', { status: 404 });
  const c = typeof r[1] === 'function' ? r[1](url) : r[1];
  return c instanceof Response ? c : Buffer.isBuffer(c) ? new Response(c) : Response.json(c);
};
test.after(() => { globalThis.fetch = deVerdade; fs.rmSync(pasta, { recursive: true, force: true }); });

const pagWiki = (id, v) => ({ [id]: { pageid: id, index: id, title: 'File:' + id, videoinfo: [{ width: 1920, height: 1080, duration: 10, size: 5e6, mime: 'video/webm', url: `https://upload.wikimedia.org/${id}.webm`, descriptionurl: 'https://commons.wikimedia.org/x',
  extmetadata: { LicenseShortName: { value: 'CC BY 4.0' }, Artist: { value: '<b>Ana</b>' } }, derivatives: [], ...v }] } });

test('Wikimedia: vídeo sem chave, tenta de novo quando está ocupada e escolhe a versão certa', async () => {
  let vezes = 0;
  respostas = [['commons.wikimedia.org', () => (++vezes === 1 ? new Response('', { status: 429 }) : vezes < 3 ? { error: { code: 'cirrussearch-too-busy-error', info: 'busy' } } : { query: { pages: {
    ...pagWiki(1, { width: 3840, height: 2160, size: 9e8, derivatives: [{ src: 'https://upload.wikimedia.org/1-480.webm', type: 'video/webm; codecs="vp9"', width: 854, height: 480 }, { src: 'https://upload.wikimedia.org/1-1080.webm', type: 'video/webm; codecs="vp9"', width: 1920, height: 1080, bandwidth: 8e6 }] }),
    ...pagWiki(2, { width: 640, height: 360 }),
    ...pagWiki(3, { mime: 'application/ogg', url: 'https://upload.wikimedia.org/3.ogv' }) } } })]];
  const { itens, avisos } = await buscar({ texto: 'mar', tipo: 'video', bancos: ['wikimedia'] });
  assert.equal(vezes, 3); assert.deepEqual(avisos, []);
  assert.deepEqual(itens.map((x) => x.id), ['1', '3'], 'o de 360p fica de fora');
  assert.equal(itens[0].url, 'https://upload.wikimedia.org/1-1080.webm'); assert.equal(itens[0].tamanho, 1e7); assert.equal(itens[0].autor, 'Ana');
  assert.equal(itens[1].ext, 'mp4'); assert.equal(itens[1].converter, true);
});
test('Wikimedia sempre ocupada: vira aviso, não trava a busca', async () => {
  respostas = [['commons.wikimedia.org', { error: { code: 'cirrussearch-too-busy-error' } }]];
  const r = await buscar({ texto: 'mar cheio', tipo: 'video', bancos: ['wikimedia'] });
  assert.equal(r.itens.length, 0); assert.match(r.avisos[0], /ocupada/);
});
test('NASA: duração e tamanho da ficha, pula conteúdo com copyright e filtra a orientação', async () => {
  const item = (id, extra = {}) => ({ href: `http://images-assets.nasa.gov/video/${id}/collection.json`, data: [{ nasa_id: id, title: 'T ' + id, center: 'HQ', ...extra }], links: [{ href: `http://images-assets.nasa.gov/${id}~thumb.jpg`, render: 'image' }] });
  respostas = [['images-api.nasa.gov', { collection: { items: [item('A b'), item('B', { description: 'Copyright Fulano' })] } }],
    ['collection.json', ['http://images-assets.nasa.gov/video/A b/A b~orig.mp4', 'http://images-assets.nasa.gov/video/A b/A b~large.mp4', 'http://images-assets.nasa.gov/video/A b/metadata.json']],
    ['metadata.json', { 'Composite:ImageSize': '3840x2160', 'QuickTime:Duration': '0:01:20' }]];
  const { itens } = await buscar({ texto: 'moon', tipo: 'video', bancos: ['nasa'] });
  assert.equal(itens.length, 1);
  assert.equal(itens[0].url, 'https://images-assets.nasa.gov/video/A%20b/A%20b~large.mp4');
  assert.deepEqual([itens[0].largura, itens[0].altura, itens[0].duracao], [1920, 1080, 80]);
  assert.equal((await buscar({ texto: 'moon', tipo: 'video', orientacao: 'vertical', bancos: ['nasa'] })).itens.length, 0);
});
test('Internet Archive: só licença de uso comercial, em boa resolução e até 400 MB', async () => {
  const doc = (identifier, licenseurl) => ({ identifier, licenseurl, title: identifier });
  const arq = (o) => ({ result: [{ name: 'um filme.mp4', width: '1920', height: '1080', size: '9000000', length: '30.5', ...o }] });
  respostas = [['advancedsearch', { response: { docs: [doc('bom', 'https://creativecommons.org/licenses/by-sa/4.0/'), doc('nc', 'https://creativecommons.org/licenses/by-nc/4.0/'), doc('pequeno', 'http://creativecommons.org/publicdomain/mark/1.0/'), doc('enorme', 'http://creativecommons.org/publicdomain/zero/1.0/')] } }],
    ['metadata/bom', arq()], ['metadata/nc', arq()], ['metadata/pequeno', arq({ width: '640', height: '480' })], ['metadata/enorme', arq({ size: '900000000' })]];
  const { itens } = await buscar({ texto: 'old "city" (film)', tipo: 'video', bancos: ['archive'] });
  assert.deepEqual(itens.map((x) => x.id), ['bom']); assert.equal(itens[0].licenca, 'CC BY-SA 4.0');
  assert.equal(itens[0].url, 'https://archive.org/download/bom/um%20filme.mp4');
});
test('ordem: a NASA só vem na frente quando o assunto é espaço', async () => {
  respostas = [['images-api.nasa.gov', { collection: { items: [{ data: [{ nasa_id: 'N' }], links: [{ href: 'https://images-assets.nasa.gov/N~orig.jpg', width: 3000, height: 2000, render: 'image' }] }] } }],
    ['commons.wikimedia.org', { query: { pages: { 7: { pageid: 7, imageinfo: [{ mime: 'image/jpeg', url: 'https://upload.wikimedia.org/7.jpg', width: 2000, height: 1500 }] } } } }]];
  const ordem = async (texto) => (await buscar({ texto, bancos: ['wikimedia', 'nasa'] })).itens.map((x) => x.banco);
  assert.deepEqual(await ordem('praia'), ['wikimedia', 'nasa']);
  assert.deepEqual(await ordem('foguete no espaço'), ['nasa', 'wikimedia']);
});
test('baixar: ids compridos não se confundem, o .ogv vira MP4 e a falha não deixa resto', async () => {
  const ogv = path.join(pasta, 'x.ogv');
  assert.equal(spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=30:d=1', '-c:v', 'libtheora', ogv]).status, 0);
  respostas = [['a.mp4', Buffer.from('um')], ['b.mp4', Buffer.from('dois')], ['c.ogv', fs.readFileSync(ogv)], ['ruim.ogv', Buffer.from('nada')]];
  const base = { banco: 'nasa', tipo: 'video', ext: 'mp4', licenca: 'x', autor: 'y' }, longo = 'KSC-20230507-MH-RLS01-TROPICS_Rocket_Launch-';
  const a = await baixar({ ...base, id: longo + 'A', url: 'https://t.nasa.gov/a.mp4' }, pasta), b = await baixar({ ...base, id: longo + 'B', url: 'https://t.nasa.gov/b.mp4' }, pasta);
  assert.notEqual(a.arquivo, b.arquivo); assert.equal(fs.readFileSync(path.join(pasta, b.arquivo), 'utf8'), 'dois');
  const c = await baixar({ ...base, banco: 'wikimedia', id: '3', converter: true, url: 'https://upload.wikimedia.org/c.ogv' }, pasta);
  assert.equal(c.arquivo, 'materiais/wikimedia-3.mp4');
  assert.match(String(spawnSync(ffmpeg, ['-hide_banner', '-i', path.join(pasta, c.arquivo)]).stderr), /Video: h264/);
  await assert.rejects(baixar({ ...base, banco: 'wikimedia', id: '4', converter: true, url: 'https://upload.wikimedia.org/ruim.ogv' }, pasta));
  assert.deepEqual(fs.readdirSync(path.join(pasta, 'materiais')).filter((f) => /parcial|-4\./.test(f)), []);
  assert.equal(fs.readFileSync(path.join(pasta, 'materiais', 'creditos.txt'), 'utf8').split('\n').filter((l) => l.includes(' — ')).length, 3);
});
