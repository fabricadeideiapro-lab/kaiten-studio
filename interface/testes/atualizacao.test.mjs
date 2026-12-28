// Atualização: só por versão publicada no GitHub (release com etiqueta vX.Y.Z), com e sem git, e a volta de versão.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RAIZ, lerJson, gravar } from './apoio.mjs';

/** um "GitHub" local e um programa instalado a partir dele (modo 'git' = clonado, 'zip' = baixado como .zip) */
export function instalacao(t, modo) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-atu-')), origem = path.join(pasta, 'origem'), raiz = path.join(pasta, 'Kaiten Studio'), dados = path.join(pasta, 'dados');
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=teste', '-c', 'user.email=teste@localhost', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: origem, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
  const versao = (v) => { gravar(path.join(origem, 'package.json'), { name: 'kaiten-studio', version: v, type: 'module' }); gravar(path.join(origem, 'package-lock.json'), { name: 'kaiten-studio', version: v }); };
  const releases = [];
  const x = {
    pasta, origem, raiz, dados, git,
    commitar(texto, v) { if (v) versao(v); fs.writeFileSync(path.join(origem, 'programa.txt'), texto); git('add', '-A'); git('commit', '-q', '-m', texto); return git('rev-parse', 'HEAD'); },
    publicar(tag, extra = {}) { git('tag', '-a', tag, '-m', tag); releases.unshift({ tag_name: tag, draft: false, prerelease: false, ...extra }); gravar(path.join(pasta, 'releases.json'), releases); },
    rodar(...args) {
      const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, path.join(raiz, 'motor', 'atualizar.mjs'), ...args],
        { cwd: raiz, encoding: 'utf8', input: '', timeout: 60_000, windowsHide: true, env: { ...process.env, APPDATA: dados, KAITEN_TESTE_ORIGEM: origem, KAITEN_GIT_ATUALIZACAO: origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio' } });
      return { codigo: r.status, saida: r.stdout + r.stderr };
    },
    programa: () => fs.readFileSync(path.join(raiz, 'programa.txt'), 'utf8'),
    versao: () => lerJson(raiz, 'package.json').version,
  };
  fs.mkdirSync(path.join(origem, 'interface'), { recursive: true }); fs.mkdirSync(path.join(origem, 'motor'));
  for (const f of ['atualizar.mjs', 'bibliotecas.mjs']) fs.copyFileSync(path.join(RAIZ, 'motor', f), path.join(origem, 'motor', f));
  fs.writeFileSync(path.join(origem, 'interface', 'servidor.mjs'), '');
  gravar(path.join(pasta, 'releases.json'), []);
  git('init', '-q', '-b', 'main'); x.commitar('primeira', '1.0.0');
  if (modo === 'git') spawnSync('git', ['-c', 'core.autocrlf=false', 'clone', '-q', origem, raiz]);
  else fs.cpSync(origem, raiz, { recursive: true, filter: (f) => path.basename(f) !== '.git' });
  return x;
}

for (const modo of ['git', 'zip']) {
  test(`${modo}: mudança no main sem versão publicada não chega a ninguém`, (t) => {
    const x = instalacao(t, modo); x.commitar('sem publicar', '1.1.0');
    const r = x.rodar('--agora', '--sem-npm');
    assert.equal(r.codigo, 0, r.saida); assert.match(r.saida, /Não há atualização/);
    assert.equal(x.programa(), 'primeira'); assert.equal(x.versao(), '1.0.0');
  });

  test(`${modo}: atualiza para a versão publicada, não para o que veio depois no main`, (t) => {
    const x = instalacao(t, modo); const sha = x.commitar('segunda', '1.1.0'); x.publicar('v1.1.0'); x.commitar('depois da publicação', '1.2.0');
    const r = x.rodar('--agora', '--sem-npm');
    assert.equal(r.codigo, 0, r.saida); assert.equal(x.programa(), 'segunda', r.saida); assert.equal(x.versao(), '1.1.0');
    assert.equal(lerJson(x.dados, 'Kaiten Studio', 'atualizacao', 'ultima.json').sha, sha);
    assert.match(x.rodar('--verificar').saida, /mais nova \(1\.1\.0\)/);
  });

  test(`${modo}: rascunho, versão de teste e etiqueta fora do padrão não contam`, (t) => {
    const x = instalacao(t, modo); x.commitar('b', '1.1.0'); x.publicar('v1.1.0', { draft: true }); x.commitar('c', '1.2.0'); x.publicar('v1.2.0', { prerelease: true });
    x.commitar('d', '1.3.0'); x.publicar('teste-1.3.0'); x.publicar('v1.3.0-beta');
    const r = x.rodar('--agora', '--sem-npm'); assert.match(r.saida, /Não há atualização/); assert.equal(x.programa(), 'primeira');
  });

  test(`${modo}: vale a maior versão publicada, e nunca uma mais velha que a instalada`, (t) => {
    const x = instalacao(t, modo); x.commitar('dez', '1.10.0'); x.publicar('v1.10.0'); x.commitar('nove', '1.9.0'); x.publicar('v1.9.0');
    assert.equal(x.rodar('--agora', '--sem-npm').codigo, 0); assert.equal(x.programa(), 'dez');
    gravar(path.join(x.pasta, 'releases.json'), [{ tag_name: 'v1.9.0', draft: false, prerelease: false }]);
    assert.equal(x.rodar('--agora', '--sem-npm').codigo, 0); assert.equal(x.programa(), 'dez'); assert.equal(x.versao(), '1.10.0');
  });

  test(`${modo}: publicação com o número trocado é recusada`, (t) => {
    const x = instalacao(t, modo); x.commitar('errada', '1.1.0'); x.publicar('v1.2.0');
    const r = x.rodar('--agora', '--sem-npm'); assert.equal(r.codigo, 1, r.saida); assert.match(r.saida, /número/); assert.equal(x.programa(), 'primeira');
  });

  test(`${modo}: o que a versão antiga do programa deixou preparado do main não é aplicado`, (t) => {
    const x = instalacao(t, modo); const sha = x.commitar('do main', '1.1.0'), atu = path.join(x.dados, 'Kaiten Studio', 'atualizacao');
    const novo = path.join(atu, 'novo'); fs.cpSync(x.origem, novo, { recursive: true, filter: (f) => path.basename(f) !== '.git' });
    gravar(path.join(atu, 'preparada.json'), { modo: modo === 'git' ? 'git' : undefined, de: '1.0.0', para: '1.1.0', sha, origem: modo === 'git' ? 'GitHub (git)' : 'GitHub', raiz: x.raiz, novoDir: novo, conflitos: [], resumo: {} });
    gravar(path.join(atu, 'aplicar.json'), {});
    x.rodar('--aplicar'); assert.equal(x.programa(), 'primeira');
  });

  test(`${modo}: a atualização publicada pode ser desfeita`, (t) => {
    const x = instalacao(t, modo); x.commitar('segunda', '1.1.0'); x.publicar('v1.1.0');
    x.rodar('--agora', '--sem-npm'); assert.equal(x.programa(), 'segunda');
    const r = x.rodar('--voltar', '--sem-npm'); assert.equal(x.programa(), 'primeira', r.saida); assert.equal(x.versao(), '1.0.0');
  });
}
