// A página do GitHub (README.md) e as imagens dela, que moram em .github/readme:
// toda imagem citada existe, a pasta não guarda arquivo sem uso, nenhuma imagem leva texto escondido
// e a pasta fica fora do .zip que a pessoa baixa (instalar e atualizar não dependem dela).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ } from './apoio.mjs';

const PASTA = '.github/readme';
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 });
const temGit = fs.existsSync(path.join(RAIZ, '.git')) && git('--version').status === 0;
const semGit = !temGit && 'pasta sem git: o .zip não traz as imagens da página';
/** os arquivos da pasta, com o caminho escrito como na página */
const arquivos = (d = PASTA) => (fs.existsSync(path.join(RAIZ, d)) ? fs.readdirSync(path.join(RAIZ, d), { withFileTypes: true }) : [])
  .flatMap((e) => (e.isDirectory() ? arquivos(`${d}/${e.name}`) : [`${d}/${e.name}`])).sort();

test('toda imagem de .github/readme citada na página existe, e a pasta não guarda arquivo sem uso', { skip: semGit }, () => {
  const citadas = [...new Set(fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8').match(/\.github\/readme\/[^\s"'<>)]+/g) || [])].sort();
  const naPasta = arquivos();
  assert.deepEqual(citadas.filter((c) => !naPasta.includes(c)), [], 'a página cita, mas o arquivo não existe');
  assert.deepEqual(naPasta.filter((a) => !citadas.includes(a)), [], 'está na pasta, mas a página não usa');
});

test('as imagens da página não levam texto escondido (EXIF, XMP, comentário)', { skip: semGit }, () => {
  for (const f of arquivos()) {
    const b = fs.readFileSync(path.join(RAIZ, f)), sobra = [];
    if (/\.jpe?g$/i.test(f)) { // blocos antes do desenho: só passam o cabeçalho JFIF (0xE0), as tabelas e o tamanho
      for (let p = 2; b[p] === 0xFF && b[p + 1] !== 0xDA; p += 2 + b.readUInt16BE(p + 2)) if ((b[p + 1] >= 0xE1 && b[p + 1] <= 0xEF) || b[p + 1] === 0xFE) sobra.push('0x' + b[p + 1].toString(16));
    } else if (/\.webp$/i.test(f)) { // pedaços do arquivo: só passam os do desenho e da animação
      for (let p = 12; p + 8 <= b.length; p += 8 + b.readUInt32LE(p + 4) + (b.readUInt32LE(p + 4) & 1)) { const id = b.toString('latin1', p, p + 4); if (!['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF'].includes(id)) sobra.push(id.trim()); }
    } else sobra.push('tipo de arquivo que este teste não sabe conferir');
    assert.deepEqual(sobra, [], f);
  }
});

test('o .zip que o GitHub monta não traz as imagens da página', { skip: semGit }, () => {
  const r = git('archive', '--format=tar', git('write-tree').stdout.toString().trim(), '--', '.github'), tar = r.stdout, nomes = [];
  assert.equal(r.status, 0, String(r.stderr));
  // cabeçalhos de 512 bytes: o nome fica no começo e o tamanho do arquivo na posição 124
  for (let p = 0; p + 512 <= tar.length && tar[p]; p += 512 + Math.ceil(parseInt(tar.toString('latin1', p + 124, p + 135), 8) / 512) * 512) nomes.push(tar.toString('utf8', p, p + 100).replace(/\0[^]*$/, ''));
  assert.ok(nomes.some((n) => n.startsWith('.github/')), 'o .zip de teste saiu sem a pasta .github');
  assert.deepEqual(nomes.filter((n) => n.startsWith(PASTA)), []);
});
