// GitHub de mentira para os testes da atualização: node --import github-falso.mjs motor\atualizar.mjs ...
// Responde às consultas com um repositório git local (KAITEN_TESTE_ORIGEM) e a lista de publicações em releases.json ao lado dele.
// KAITEN_TESTE_CONSULTAS=N: só as N primeiras consultas a api.github.com são atendidas; as outras levam 403, como no limite de consultas
// de verdade (baixar arquivo de codeload e raw não gasta consulta). KAITEN_TESTE_SEM_INTERNET=1: nada responde.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const origem = process.env.KAITEN_TESTE_ORIGEM;
const LIMITE = process.env.KAITEN_TESTE_CONSULTAS === undefined ? Infinity : Number(process.env.KAITEN_TESTE_CONSULTAS);
let consultas = 0;
// core.autocrlf=false: o GitHub entrega os arquivos como estão no commit; o git do Windows trocaria o fim de linha ao montar o .zip
const git = (...a) => { const r = spawnSync('git', ['-c', 'core.autocrlf=false', ...a], { cwd: origem, maxBuffer: 64 * 1024 * 1024 }); if (r.status !== 0) throw new Error(String(r.stderr)); return r.stdout; };
const texto = (...a) => git(...a).toString().trim();
const json = (d, status = 200) => new Response(JSON.stringify(d), { status });
const commit = (ref) => { const sha = texto('rev-parse', `${ref}^{commit}`); return { sha, commit: { message: texto('log', '-1', '--format=%B', sha), committer: { date: texto('log', '-1', '--format=%cI', sha) }, tree: { sha: texto('rev-parse', `${sha}^{tree}`) } } }; };

globalThis.fetch = async (endereco) => {
  const u = new URL(String(endereco)), p = decodeURIComponent(u.pathname);
  const recusada = u.hostname === 'api.github.com' && ++consultas > LIMITE;
  fs.appendFileSync(path.join(path.dirname(origem), 'consultas.txt'), (recusada ? 'RECUSADA ' : '') + u.href + '\n');
  if (recusada) return json({ message: 'API rate limit exceeded' }, 403);
  try {
    if (u.hostname === '127.0.0.1' || process.env.KAITEN_TESTE_SEM_INTERNET === '1') throw new TypeError('fetch failed'); // o programa está fechado (ou não há internet)
    if (u.hostname === 'raw.githubusercontent.com') return new Response(git('show', p.split('/').slice(3).join('/').replace('/', ':')));
    if (u.hostname === 'codeload.github.com') return new Response(git('archive', '--format=zip', '--prefix=kaiten-studio/', p.split('/').slice(4).join('/')));
    const rota = p.split('/').slice(4).join('/');
    if (rota === 'releases') return json(JSON.parse(fs.readFileSync(path.join(path.dirname(origem), 'releases.json'), 'utf8')));
    if (rota === 'commits') return json(texto('log', '-10', '--format=%H', u.searchParams.get('sha')).split('\n').map(commit));
    if (rota.startsWith('commits/')) return /^commits\/(refs\/tags\/|main$|[0-9a-f]{40}$)/.test(rota) ? json(commit(rota.slice(8))) : json({ message: 'No commit found' }, 422); // como o de verdade
    if (rota.startsWith('compare/')) {
      const [a, b] = rota.slice(8).split('...'), l = texto('log', '--reverse', '--format=%H', `${a}..${b}`).split('\n').filter(Boolean);
      return json({ ahead_by: l.length, commits: l.map(commit) });
    }
    if (/^git\/blobs\/[0-9a-f]{40}$/.test(rota)) { git('cat-file', '-e', rota.slice(10) + '^{blob}'); return json({ sha: rota.slice(10) }); } // não existe → cai no 404, como o de verdade
    if (rota.startsWith('git/trees/')) return json({ tree: texto('ls-tree', '-r', rota.slice(10)).split('\n').map((l) => { const [, tipo, sha, nome] = l.match(/^\S+ (\S+) (\S+)\t(.+)$/); return { path: nome, type: tipo, sha }; }) });
  } catch (e) { if (e instanceof TypeError) throw e; }
  return json({ message: 'Not Found' }, 404);
};
