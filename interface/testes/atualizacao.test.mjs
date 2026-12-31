// Atualização: só por versão publicada no GitHub (release com etiqueta vX.Y.Z), com e sem git, e a volta de versão.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RAIZ, abrirPrograma, espera, lerJson, gravar } from './apoio.mjs';

/** um "GitHub" local e um programa instalado a partir dele (modo 'git' = clonado, 'zip' = baixado como .zip) */
export function instalacao(t, modo) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-atu-')), origem = path.join(pasta, 'origem'), raiz = path.join(pasta, 'Kaiten Studio'), dados = path.join(pasta, 'dados');
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=teste', '-c', 'user.email=teste@localhost', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: origem, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
  const versao = (v) => { gravar(path.join(origem, 'package.json'), { name: 'kaiten-studio', version: v, type: 'module' }); gravar(path.join(origem, 'package-lock.json'), { name: 'kaiten-studio', version: v }); };
  const releases = [];
  const x = {
    pasta, origem, raiz, dados, git, env: {}, // env = variáveis a mais para o atualizador (ex.: KAITEN_TESTE_CONSULTAS)
    commitar(texto, v) { if (v) versao(v); fs.writeFileSync(path.join(origem, 'programa.txt'), texto); git('add', '-A'); git('commit', '-q', '-m', texto); return git('rev-parse', 'HEAD'); },
    publicar(tag, extra = {}) { git('tag', '-a', tag, '-m', tag); releases.unshift({ tag_name: tag, draft: false, prerelease: false, ...extra }); gravar(path.join(pasta, 'releases.json'), releases); },
    rodar(...args) { return x.rodarCom('', ...args); },
    rodarCom(input, ...args) { // input = o que a pessoa responde
      const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, path.join(raiz, 'motor', 'atualizar.mjs'), ...args],
        { cwd: raiz, encoding: 'utf8', input, timeout: 60_000, windowsHide: true, env: { ...process.env, APPDATA: dados, KAITEN_TESTE_ORIGEM: origem, KAITEN_GIT_ATUALIZACAO: origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio', ...x.env } });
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

// ---------------------------------------------------------------- a versão nova não abriu: o "Abrir Kaiten Studio.bat" oferece a volta
// no Windows a pergunta é uma caixa na tela: outro processo espera ela aparecer, anota o que ela diz e aperta o botão, como uma pessoa
const JANELAS = `Add-Type -Namespace K -Name W -MemberDefinition '[DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c,string t); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetDlgItemText(IntPtr h,int id,System.Text.StringBuilder s,int n); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);'`;
function apertar(botao, arq) {
  const ps = `${JANELAS}
[IO.File]::WriteAllText('${arq}.pronto', 'x')
for ($i = 0; $i -lt 300; $i++) { $h = [K.W]::FindWindow('#32770', 'Kaiten Studio'); if ($h -ne [IntPtr]::Zero) { Start-Sleep -Milliseconds 700; $t = New-Object Text.StringBuilder 600; [void][K.W]::GetDlgItemText($h, 65535, $t, 600)
[IO.File]::WriteAllText('${arq}', (@{ visivel = [K.W]::IsWindowVisible($h); texto = $t.ToString() } | ConvertTo-Json)); [void][K.W]::PostMessage($h, 0x111, [IntPtr]${botao}, [IntPtr]::Zero); break }; Start-Sleep -Milliseconds 200 }`;
  return spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { windowsHide: true, stdio: 'ignore' });
}
async function responder(x, letra) {
  if (process.platform !== 'win32') return x.rodarCom(letra + '\n', '--voltar', '--perguntar', '--sem-npm');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-caixa-')), arq = path.join(pasta, 'caixa.json'), p = apertar(letra === 's' ? 6 : 7, arq);
  try {
    for (let i = 0; i < 150 && !fs.existsSync(arq + '.pronto'); i++) await espera(200);
    const r = x.rodarCom('', '--voltar', '--perguntar', '--sem-npm');
    assert.ok(fs.existsSync(arq), 'a caixa não apareceu: ' + r.saida);
    const c = lerJson(arq); assert.equal(c.visivel, true, 'a caixa abriu escondida');
    return { ...r, saida: c.texto + '\n' + r.saida };
  } finally { p.kill(); fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
}
for (const modo of ['git', 'zip']) {
  const atualizada = (t) => { const x = instalacao(t, modo); x.commitar('segunda', '1.1.0'); x.publicar('v1.1.0'); x.rodar('--agora', '--sem-npm'); assert.equal(x.programa(), 'segunda'); return x; };
  test(`${modo}: não abriu depois de atualizar: pergunta e, com o sim, volta`, async (t) => {
    const x = atualizada(t), r = await responder(x, 's');
    assert.match(r.saida, /1\.1\.0 não abriu.*1\.0\.0/s); assert.equal(x.programa(), 'primeira', r.saida);
  });
  test(`${modo}: não abriu depois de atualizar: com o não, nada muda`, async (t) => {
    const x = atualizada(t), r = await responder(x, 'n');
    assert.match(r.saida, /não abriu/); assert.equal(r.codigo, 1); assert.equal(x.programa(), 'segunda');
  });
  test(`${modo}: a versão nova já abriu uma vez: a falha é outra e a volta não é oferecida`, (t) => {
    const x = atualizada(t), f = path.join(x.dados, 'Kaiten Studio', 'atualizacao', 'ultima.json'); gravar(f, { ...lerJson(f), abriu: true });
    const r = x.rodarCom('s\n', '--voltar', '--perguntar', '--sem-npm');
    assert.equal(r.codigo, 1); assert.equal(r.saida.trim(), ''); assert.equal(x.programa(), 'segunda');
  });
}
test('nunca atualizou: nada para oferecer', (t) => { const r = instalacao(t, 'zip').rodarCom('s\n', '--voltar', '--perguntar'); assert.equal(r.codigo, 1); assert.equal(r.saida.trim(), ''); });

test('o programa que abriu anota que a versão nova funciona', async () => {
  let f; const prog = await abrirPrograma({ antes: (appdata) => { f = path.join(appdata, 'Kaiten Studio', 'atualizacao', 'ultima.json'); gravar(f, { de: '1.0.0', para: '1.1.0' }); } });
  try { for (let i = 0; i < 40 && !lerJson(f).abriu; i++) await espera(200); assert.equal(lerJson(f).abriu, true); assert.equal(lerJson(f).para, '1.1.0'); } finally { await prog.fechar(); }
});

test('Abrir Kaiten Studio.bat: se não abrir, oferece a volta e só então tenta de novo', () => {
  const l = fs.readFileSync(path.join(RAIZ, 'Abrir Kaiten Studio.bat'), 'utf8').split(/\r?\n/).map((x) => x.trim());
  const abre = l.indexOf('node interface\\servidor.mjs --janela'), volta = l.indexOf('node motor\\atualizar.mjs --voltar --perguntar'), denovo = l.lastIndexOf('node interface\\servidor.mjs --janela');
  assert.ok(abre > 0 && abre < volta && volta < denovo, l.join('\n'));
  assert.equal(l[abre + 1], 'if not errorlevel 1 exit /b 0'); assert.equal(l[volta + 1], 'if errorlevel 1 (');
});

// ---------------------------------------------------------------- "mudanças suas" só para quem mexeu de verdade
// Arquivo do programa que a versão nova troca: programa.txt. "Mexer" = a pessoa mudou esse arquivo neste computador (ex.: criou um estilo).
const DA_PESSOA = ['projetos/video-meu/pedido.json', 'projetos/video-meu/video.mp4', 'sons/meu.mp3', 'cenas/minha/cena.js', 'estilos/meu/GUIA.md', 'modelos-voz/voz.bin', 'premium/kit.json'];
const AFIRMA = /mudanças feitas neste computador|foram mudados neste computador|criados por você|Trazer minhas mudanças|peça ao Claude|para o Claude/; // o que só vale para quem mexeu
const NAO_SABE = /não deu para conferir/;
/** tudo o que é da pessoa, arquivo por arquivo (fora a pasta que a atualização cria para guardar cópias) */
function daPessoa(raiz, pasta = raiz, s = {}) {
  for (const d of fs.readdirSync(pasta, { withFileTypes: true })) {
    const f = path.join(pasta, d.name), r = path.relative(raiz, f).split(path.sep).join('/');
    if (pasta === raiz && !['projetos', 'sons', 'cenas', 'estilos', 'modelos-voz', 'premium'].includes(d.name)) continue;
    if (/^projetos\/atualizacao-/.test(r)) continue;
    if (d.isDirectory()) daPessoa(raiz, f, s); else s[r] = fs.readFileSync(f, 'utf8');
  }
  return s;
}
/** instalação 1.0.0 (com etiqueta no GitHub, a não ser com etiqueta: false) já em uso, e a 1.1.0 publicada */
function emUso(t, modo, { etiqueta = true } = {}) {
  const x = instalacao(t, modo), atu = path.join(x.dados, 'Kaiten Studio', 'atualizacao');
  if (etiqueta) x.git('tag', '-a', 'v1.0.0', '-m', 'v1.0.0');
  x.commitar('segunda', '1.1.0'); x.publicar('v1.1.0');
  for (const f of DA_PESSOA) { fs.mkdirSync(path.dirname(path.join(x.raiz, f)), { recursive: true }); fs.writeFileSync(path.join(x.raiz, f), 'da pessoa: ' + f); }
  fs.mkdirSync(path.join(x.raiz, 'node_modules'), { recursive: true }); // as bibliotecas estão no lugar: atualizar não precisa instalar nada
  const antes = daPessoa(x.raiz);
  return Object.assign(x, {
    atu, ultima: () => lerJson(atu, 'ultima.json'),
    mexer(texto = 'primeira\nESTILO DA PESSOA') { fs.writeFileSync(path.join(x.raiz, 'programa.txt'), texto); return texto; },
    consultas: () => fs.readFileSync(path.join(x.pasta, 'consultas.txt'), 'utf8').trim().split('\n'),
    guardadas: () => fs.readdirSync(path.join(x.raiz, 'projetos')).filter((n) => n.startsWith('atualizacao-')),
    /** o .zip do código de uma versão, como o GitHub entrega (uma pasta em cima, sem lista de arquivos) */
    zipDoCodigo(tag) { const f = path.join(x.pasta, `codigo-${tag}.zip`); fs.writeFileSync(f, spawnSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=zip', `--prefix=kaiten-studio-${tag.slice(1)}/`, tag], { cwd: x.origem, maxBuffer: 64 * 1024 * 1024 }).stdout); return f; },
    /** nada da pessoa mudou nem sumiu */
    intacto() { assert.deepEqual(daPessoa(x.raiz), antes, 'a atualização mexeu no que é da pessoa'); },
    /** sem aviso: nada guardado, nada dito */
    semAviso(r) {
      assert.equal(r.codigo, 0, r.saida); const u = x.ultima();
      assert.deepEqual(u.conflitos, [], r.saida); assert.equal(u.pastaMescla, null); assert.deepEqual(x.guardadas(), []);
      assert.doesNotMatch(r.saida, AFIRMA); assert.doesNotMatch(r.saida, NAO_SABE); x.intacto();
    },
    /** a pessoa mexeu e o programa sabe: cópia guardada, aviso e o caminho do botão */
    comAviso(r, meu) {
      assert.equal(r.codigo, 0, r.saida); const u = x.ultima(), pasta = path.join(x.raiz, u.pastaMescla || 'nao-guardou');
      assert.deepEqual(u.conflitos, ['programa.txt'], r.saida); assert.equal(u.incerto, false);
      assert.equal(fs.readFileSync(path.join(pasta, 'seu', 'programa.txt'), 'utf8'), meu); assert.equal(lerJson(pasta, 'pedido.json').incerto, false);
      assert.match(r.saida, /1 arquivo\(s\) tinham mudanças feitas neste computador/); assert.doesNotMatch(r.saida, NAO_SABE); x.intacto();
    },
    /** o programa não tem como saber: guarda a cópia e diz a pasta, sem dizer que a mudança é da pessoa e sem mandar chamar a IA */
    semSaber(r, comoEstava) {
      assert.equal(r.codigo, 0, r.saida); const u = x.ultima(), pasta = path.join(x.raiz, u.pastaMescla || 'nao-guardou');
      assert.deepEqual(u.conflitos, ['programa.txt'], r.saida); assert.equal(u.incerto, true);
      assert.equal(fs.readFileSync(path.join(pasta, 'seu', 'programa.txt'), 'utf8'), comoEstava); assert.equal(lerJson(pasta, 'pedido.json').incerto, true);
      assert.match(r.saida, NAO_SABE); assert.ok(r.saida.includes(path.join('projetos', path.basename(pasta))), 'não disse a pasta: ' + r.saida);
      assert.doesNotMatch(r.saida, AFIRMA); x.intacto();
    },
  });
}

for (const modo of ['git', 'zip']) {
  // sem git, 2 consultas dão para saber que tem versão nova; as que descobrem como os arquivos vieram são todas recusadas
  const recusando = { KAITEN_TESTE_CONSULTAS: modo === 'git' ? '1' : '2' };
  test(`${modo}: quem não mexeu em nada não recebe aviso de mudanças, mesmo com o GitHub recusando consultas`, (t) => {
    const x = emUso(t, modo); Object.assign(x.env, recusando);
    const r = x.rodar('--agora'); assert.equal(x.programa(), 'segunda', r.saida); x.semAviso(r);
    if (modo === 'zip') assert.ok(x.consultas().some((l) => l.startsWith('RECUSADA ')), 'o GitHub de mentira não recusou nada: ' + x.consultas().join(' | '));
  });
  test(`${modo}: quem mexeu de verdade continua com a cópia guardada e o aviso`, (t) => {
    const x = emUso(t, modo), meu = x.mexer();
    const r = x.rodar('--agora'); assert.equal(x.programa(), 'segunda', r.saida); x.comAviso(r, meu);
    assert.match(r.saida, /1 arquivo\(s\) foram mudados neste computador/); // o aviso de antes de atualizar
  });
  test(`${modo}: pelo arquivo .zip do código, quem não mexeu em nada não recebe aviso (GitHub recusando consultas)`, (t) => {
    const x = emUso(t, modo); x.env.KAITEN_TESTE_CONSULTAS = '0';
    const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.semAviso(r);
  });
  test(`${modo}: pelo arquivo .zip do código, quem mexeu de verdade continua com a cópia guardada e o aviso`, (t) => {
    const x = emUso(t, modo), meu = x.mexer();
    const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.comAviso(r, meu);
  });
}

test('zip: GitHub recusando consultas e arquivo mexido: guarda a cópia e diz a pasta, sem dizer que a mudança é da pessoa', (t) => {
  // só a etiqueta da versão para comparar: arquivo diferente dela pode ser da pessoa ou de quem instalou pelo .zip do main, entre duas versões
  const x = emUso(t, 'zip'), meu = x.mexer(); x.env.KAITEN_TESTE_CONSULTAS = '2';
  const r = x.rodar('--agora'); assert.equal(x.programa(), 'segunda', r.saida); x.semSaber(r, meu);
});
test('zip: sem consultas e sem a etiqueta da versão instalada, o programa não sabe: guarda e diz a pasta, sem afirmar nada', (t) => {
  const x = emUso(t, 'zip', { etiqueta: false }); x.env.KAITEN_TESTE_CONSULTAS = '2';
  const r = x.rodar('--agora'); assert.equal(x.programa(), 'segunda', r.saida); x.semSaber(r, 'primeira');
});
test('zip: pelo arquivo .zip do código e sem internet, o programa não sabe: guarda e diz a pasta, sem afirmar nada', (t) => {
  const x = emUso(t, 'zip'); x.env.KAITEN_TESTE_SEM_INTERNET = '1';
  const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.semSaber(r, 'primeira');
});
for (const mexeu of [false, true])
  test(`zip: na 2ª atualização o programa sabe pela cópia que ele mesmo guardou, sem gastar consulta (${mexeu ? 'arquivo mexido' : 'nada mexido'})`, (t) => {
    const x = emUso(t, 'zip'); x.semAviso(x.rodar('--agora'));
    const meu = mexeu ? x.mexer('segunda\nESTILO DA PESSOA') : null;
    x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0'); fs.rmSync(path.join(x.pasta, 'consultas.txt')); x.env.KAITEN_TESTE_CONSULTAS = '3'; // 3 = saber que tem versão nova e o que mudou
    const r = x.rodar('--agora'); assert.equal(x.programa(), 'terceira', r.saida);
    assert.deepEqual(x.consultas().filter((l) => /git\/trees|commits\/[0-9a-f]{40}$|\/zip\/refs\/tags/.test(l)), [], 'gastou consulta ou download para saber o que já sabia');
    if (!mexeu) return x.semAviso(r);
    x.comAviso(r, meu); assert.equal(fs.readFileSync(path.join(x.raiz, x.ultima().pastaMescla, 'original', 'programa.txt'), 'utf8'), 'segunda');
  });
test('zip: o que o GitHub disse de uma versão anterior não vale para a versão instalada agora', (t) => {
  const x = emUso(t, 'zip'); x.semAviso(x.rodar('--agora')); // 1.0.0 → 1.1.0
  x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0'); x.semAviso(x.rodar('--agora')); // 1.1.0 → 1.2.0: o que ficou anotado é como a 1.1.0 veio
  fs.rmSync(path.join(x.atu, 'base'), { recursive: true }); // a cópia da 1.2.0 não ficou guardada
  x.commitar('quarta', '1.3.0'); x.publicar('v1.3.0');
  const r = x.rodar('--zip', x.zipDoCodigo('v1.3.0')); assert.equal(x.programa(), 'quarta', r.saida); x.semAviso(r);
});
test('zip: atualizou três vezes e voltou uma: o que o GitHub disse lá na primeira não vale para o commit que está na pasta agora', (t) => {
  const x = emUso(t, 'zip'); x.semAviso(x.rodar('--agora')); // 1.0.0 → 1.1.0: o que ficou anotado é como a 1.0.0 e a 1.1.0 vieram
  const gh = path.join(x.atu, 'base-github.json'), { versao, ...antigo } = lerJson(gh); assert.equal(versao, '1.0.0'); gravar(gh, antigo); // o programa antigo não anotava a versão
  x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0'); x.semAviso(x.rodar('--agora')); // daqui em diante a cópia guardada responde, sem consulta
  x.commitar('quarta', '1.3.0'); x.publicar('v1.3.0'); x.semAviso(x.rodar('--agora'));
  const v = x.rodar('--voltar', '--sem-npm'); assert.equal(x.programa(), 'terceira', v.saida); // voltou para a 1.2.0: a cópia guardada era da 1.3.0 e saiu
  assert.equal(lerJson(gh).sha, antigo.sha, 'a anotação antiga do GitHub continua lá');
  x.env.KAITEN_TESTE_CONSULTAS = '0'; // com o GitHub recusando, o programa compara com o .zip do commit que está na pasta (se aceitasse a anotação antiga, ficaria sem saber)
  const r = x.rodar('--zip', x.zipDoCodigo('v1.3.0')); assert.equal(x.programa(), 'quarta', r.saida); x.semAviso(r);
});
for (const mexeu of [false, true])
  test(`zip: GitHub recusando, com o commit anotado e sem a cópia da última atualização (voltou uma versão): compara com o .zip do commit instalado (${mexeu ? 'arquivo mexido' : 'nada mexido'})`, (t) => {
    const x = emUso(t, 'zip'); x.semAviso(x.rodar('--agora')); // 1.0.0 → 1.1.0: o commit instalado fica anotado
    x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0'); x.semAviso(x.rodar('--agora'));
    const v = x.rodar('--voltar', '--sem-npm'); assert.equal(x.programa(), 'segunda', v.saida); // voltou para a 1.1.0: a cópia guardada saiu
    const meu = mexeu ? x.mexer('segunda\nESTILO DA PESSOA') : null, antes = x.consultas().length; x.env.KAITEN_TESTE_CONSULTAS = '2';
    const r = x.rodar('--agora'), c = x.consultas().slice(antes); assert.equal(x.programa(), 'terceira', r.saida);
    assert.ok(c.some((l) => l.startsWith('RECUSADA ')), 'o GitHub de mentira não recusou nada: ' + c.join(' | '));
    assert.equal(c.filter((l) => /codeload\.github\.com\/.+\/zip\/[0-9a-f]{40}$/.test(l)).length, 2, 'o .zip do commit instalado e o da versão nova: ' + c.join(' | '));
    if (mexeu) x.comAviso(r, meu); else x.semAviso(r);
  });
test('zip: versão mais nova copiada por cima da pasta: o que o GitHub disse da versão antiga não vale, e com o GitHub recusando o programa compara com a etiqueta da versão que está na pasta', (t) => {
  const x = emUso(t, 'zip', { etiqueta: false }), node = (codigo) => spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, '--input-type=module', '-e', codigo],
    { cwd: x.raiz, encoding: 'utf8', windowsHide: true, env: { ...process.env, APPDATA: x.dados, KAITEN_TESTE_ORIGEM: x.origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio' } });
  x.git('reset', '-q', '--hard', 'HEAD~1'); // o GitHub ainda só tem a 1.0.0
  const p = node(`await (await import(${JSON.stringify(pathToFileURL(path.join(x.raiz, 'motor', 'atualizar.mjs')).href)})).prepararBase();`); assert.equal(p.status, 0, p.stderr);
  assert.equal(lerJson(x.atu, 'base-github.json').versao, '1.0.0');
  x.commitar('segunda', '1.1.1'); x.git('tag', '-a', 'v1.1.1', '-m', 'v1.1.1'); for (const a of ['programa.txt', 'package.json', 'package-lock.json']) fs.copyFileSync(path.join(x.origem, a), path.join(x.raiz, a)); // a pessoa copiou a 1.1.1 por cima
  x.commitar('terceira', '1.2.0'); x.git('tag', '-a', 'v1.2.0', '-m', 'v1.2.0'); x.env.KAITEN_TESTE_CONSULTAS = '0';
  const r = x.rodar('--zip', x.zipDoCodigo('v1.2.0')); assert.equal(x.programa(), 'terceira', r.saida); x.semAviso(r); // (se aceitasse a anotação da 1.0.0, ficaria sem saber)
});
/**
 * Instalada pelo .zip do main há mais de 10 commits, sem commit anotado: o GitHub mostra os 10 últimos commits e a etiqueta, e o que veio
 * na instalação (programa.txt, interface/servidor.mjs e o Abrir.bat, com o fim de linha do Windows) não está em nenhum deles.
 * velhos = mais arquivos do programa na mesma situação.
 */
function antigaDoMain(t, { velhos = 0 } = {}) {
  const x = emUso(t, 'zip', { etiqueta: false }), velho = (pasta, i, texto) => { const f = path.join(pasta, 'motor', 'velho', i + '.txt'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, texto + i); };
  for (let i = 0; i < velhos; i++) { velho(x.raiz, i, 'a'); velho(x.origem, i, 'a'); }
  for (const pasta of [x.raiz, x.origem]) fs.writeFileSync(path.join(pasta, 'Abrir.bat'), '@echo off\r\necho 1\r\n'); // o .bat fica no git como está, em CRLF
  x.commitar('segunda');
  for (let i = 0; i < velhos; i++) velho(x.origem, i, 'b');
  fs.writeFileSync(path.join(x.origem, 'Abrir.bat'), '@echo off\r\necho 2\r\n');
  for (let i = 1; i <= 11; i++) { fs.writeFileSync(path.join(x.origem, 'interface', 'servidor.mjs'), `// ${i}\n`); x.commitar('meio ' + i); }
  x.commitar('ultima', '1.2.0'); x.publicar('v1.2.0');
  return Object.assign(x, { conferidos: () => x.consultas().filter((l) => l.includes('/git/blobs/')) });
}
const servidorNovo = (x) => { assert.equal(fs.readFileSync(path.join(x.raiz, 'interface', 'servidor.mjs'), 'utf8'), '// 11\n'); assert.equal(fs.readFileSync(path.join(x.raiz, 'Abrir.bat'), 'utf8'), '@echo off\r\necho 2\r\n'); };
for (const como of ['Atualizar agora', 'Tenho o arquivo .zip']) {
  const atualizar = (x) => (como === 'Atualizar agora' ? x.rodar('--agora') : x.rodar('--zip', x.zipDoCodigo('v1.2.0')));
  test(`zip do main antigo (${como}): sem mexer em nada e com o GitHub respondendo, nenhum aviso`, (t) => {
    const x = antigaDoMain(t), r = atualizar(x); assert.equal(x.programa(), 'ultima', r.saida); x.semAviso(r); servidorNovo(x);
    assert.equal(x.conferidos().length, 3, 'uma consulta por arquivo diferente: ' + x.consultas().join(' | ')); assert.ok(!x.consultas().some((l) => l.startsWith('RECUSADA ')));
  });
  test(`zip do main antigo (${como}): quem mexeu num arquivo continua com a cópia guardada, o aviso e o botão, só desse arquivo`, (t) => {
    const x = antigaDoMain(t), meu = x.mexer(), r = atualizar(x); assert.equal(x.programa(), 'ultima', r.saida); x.comAviso(r, meu); servidorNovo(x);
  });
}
test('zip do main antigo: o GitHub passa a recusar no meio da conferência: o que faltou conferir fica guardado, sem afirmar nada', (t) => {
  const x = antigaDoMain(t); x.env.KAITEN_TESTE_CONSULTAS = '16'; // 2 para achar a versão nova, 12 para os últimos commits e 2 arquivos conferidos
  const r = x.rodar('--agora'), c = x.consultas(); assert.equal(x.programa(), 'ultima', r.saida);
  assert.deepEqual(c.filter((l) => l.includes('/git/blobs/')).map((l) => l.startsWith('RECUSADA ')), [false, false, true], c.join(' | '));
  x.semSaber(r, 'primeira'); servidorNovo(x); // os arquivos que deu para conferir eram do programa: trocados sem aviso
});
test('zip do main antigo: com mais arquivos diferentes do que o teto de consultas, o programa não pergunta e não afirma nada', (t) => {
  const x = antigaDoMain(t, { velhos: 31 }), r = x.rodar('--agora'), u = x.ultima(); assert.equal(x.programa(), 'ultima', r.saida);
  assert.equal(u.conflitos.length, 34, r.saida); assert.equal(u.incerto, true); assert.deepEqual(x.conferidos(), [], 'gastou consulta sem poder chegar a uma resposta');
  assert.match(r.saida, NAO_SABE); assert.doesNotMatch(r.saida, AFIRMA); x.intacto();
  assert.equal(fs.readFileSync(path.join(x.raiz, u.pastaMescla, 'seu', 'motor', 'velho', '30.txt'), 'utf8'), 'a30');
});
/** o git, dentro da pasta do programa, como a pessoa usaria */
const gitDaPessoa = (x) => (...a) => { const r = spawnSync('git', ['-c', 'user.name=pessoa', '-c', 'user.email=pessoa@localhost', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...a], { cwd: x.raiz, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
test('git: mudança gravada em commit só neste computador: pelo .zip do código, a cópia fica guardada, com o aviso, e o arquivo que a pessoa criou não some', (t) => {
  const x = emUso(t, 'git'), naPasta = gitDaPessoa(x), meu = x.mexer(), criado = path.join(x.raiz, 'motor', 'estilo-da-pessoa.mjs');
  fs.writeFileSync(criado, '// criado pela pessoa');
  naPasta('add', 'programa.txt', 'motor/estilo-da-pessoa.mjs'); naPasta('commit', '-q', '-m', 'meu estilo');
  assert.equal(naPasta('status', '--porcelain', '--untracked-files=no'), '', 'para o "git status" não há nada mudado: está tudo em commit');
  const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.comAviso(r, meu);
  assert.equal(fs.existsSync(criado) && fs.readFileSync(criado, 'utf8'), '// criado pela pessoa', 'o arquivo que a pessoa criou e gravou em commit sumiu');
});
test('git: commit da pessoa que não toca no arquivo que a versão nova muda: pelo .zip do código, nenhum aviso', (t) => {
  const x = emUso(t, 'git'), naPasta = gitDaPessoa(x), criado = path.join(x.raiz, 'motor', 'estilo-da-pessoa.mjs');
  fs.writeFileSync(criado, '// criado pela pessoa'); naPasta('add', 'motor/estilo-da-pessoa.mjs'); naPasta('commit', '-q', '-m', 'meu estilo');
  const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.semAviso(r);
  assert.equal(fs.existsSync(criado) && fs.readFileSync(criado, 'utf8'), '// criado pela pessoa', 'o arquivo que a pessoa criou e gravou em commit sumiu');
});
test('git: depois de um "Atualizar agora", a atualização seguinte pelo .zip do código não chama de "mudança sua" o que o próprio programa trouxe', (t) => {
  const x = emUso(t, 'git'), saiu = path.join('motor', 'sai-na-proxima.mjs');
  fs.writeFileSync(path.join(x.origem, saiu), '// arquivo do programa que a versão seguinte tira'); x.commitar('segunda', '1.1.1'); x.publicar('v1.1.1');
  x.semAviso(x.rodar('--agora')); // a pasta avança pelo programa; os ramos do endereço de origem continuam no commit do dia do clone
  fs.rmSync(path.join(x.origem, saiu)); x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0');
  const r = x.rodar('--zip', x.zipDoCodigo('v1.2.0')); assert.equal(x.programa(), 'terceira', r.saida); x.semAviso(r);
  assert.ok(!fs.existsSync(path.join(x.raiz, saiu)), 'o arquivo que saiu do programa continua na pasta');
});
/** a pessoa grava a mudança em commit (um arquivo do programa mudado e um arquivo criado) e envia para um repositório dela */
function enviadoParaElaMesma(x, { soDela }) {
  const naPasta = gitDaPessoa(x), meu = x.mexer(), criado = path.join(x.raiz, 'motor', 'estilo-da-pessoa.mjs'), dela = path.join(x.pasta, 'repositorio-da-pessoa.git');
  assert.equal(spawnSync('git', ['init', '-q', '--bare', dela]).status, 0);
  if (soDela) naPasta('remote', 'remove', 'origin'); // a pasta veio de uma cópia dela: o endereço oficial não está em lugar nenhum
  naPasta('remote', 'add', soDela ? 'origin' : 'meu', dela);
  fs.writeFileSync(criado, '// criado pela pessoa'); naPasta('add', 'programa.txt', 'motor/estilo-da-pessoa.mjs'); naPasta('commit', '-q', '-m', 'meu estilo');
  naPasta('push', '-q', soDela ? 'origin' : 'meu', 'HEAD:refs/heads/main');
  assert.equal(naPasta('status', '--porcelain', '--untracked-files=no'), '', 'para o "git status" não há nada mudado: está tudo em commit');
  return { meu, ficou: () => assert.equal(fs.existsSync(criado) && fs.readFileSync(criado, 'utf8'), '// criado pela pessoa', 'o arquivo que a pessoa criou e gravou em commit sumiu') };
}
// o endereço oficial: nos testes é o de KAITEN_GIT_ATUALIZACAO; no programa de verdade, o que termina com o nome do repositório (com ou sem .git, maiúsculas ou não)
for (const oficial of ['o endereço dos testes', 'o nome do repositório, como no programa de verdade'])
  test(`git: commit enviado para um repositório da própria pessoa (um segundo endereço) continua sendo mudança dela: pelo .zip do código, cópia guardada, aviso, e o arquivo criado não some (oficial = ${oficial})`, (t) => {
    const x = emUso(t, 'git'), { meu, ficou } = enviadoParaElaMesma(x, { soDela: false });
    if (oficial !== 'o endereço dos testes') Object.assign(x.env, { KAITEN_GIT_ATUALIZACAO: '', KAITEN_REPO_ATUALIZACAO: `${path.basename(x.pasta)}/origem`.toUpperCase() });
    const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.comAviso(r, meu); ficou();
  });
test('git: o único endereço da pasta é um repositório da própria pessoa: pelo .zip do código, a cópia fica guardada, ninguém afirma nada e ninguém pergunta ao GitHub', (t) => {
  const x = emUso(t, 'git'), { meu, ficou } = enviadoParaElaMesma(x, { soDela: true }), naPasta = gitDaPessoa(x);
  // nem uma resposta do GitHub que tenha ficado guardada para esta pasta e este commit vale (aqui ela diria que os dois arquivos são do programa)
  gravar(path.join(x.atu, 'base-github.json'), { raiz: x.raiz, sha: naPasta('rev-parse', 'HEAD').trim(), versao: '1.0.0', exata: true, em: new Date().toISOString(),
    arquivos: Object.fromEntries(['programa.txt', 'motor/estilo-da-pessoa.mjs'].map((a) => [a, [naPasta('hash-object', a).trim()]])) });
  const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.semSaber(r, meu); ficou();
  // na pasta clonada o git pode ter trocado o fim de linha dos arquivos (Windows): comparado com o GitHub, nada bateria e tudo viraria "mudança sua"
  assert.deepEqual(x.consultas().filter((l) => l.includes('github')), [], 'perguntou ao GitHub numa pasta clonada');
});
test('git sem endereço de origem (a pessoa criou o git por cima da pasta): pelo .zip do código, o git não sabe o que é do programa e ninguém afirma nada', (t) => {
  const x = emUso(t, 'zip'), naPasta = gitDaPessoa(x); x.env.KAITEN_TESTE_SEM_INTERNET = '1';
  naPasta('init', '-q', '-b', 'main'); naPasta('add', 'programa.txt', 'package.json', 'package-lock.json', 'motor', 'interface'); naPasta('commit', '-q', '-m', 'como estava');
  const r = x.rodar('--zip', x.zipDoCodigo('v1.1.0')); assert.equal(x.programa(), 'segunda', r.saida); x.semSaber(r, 'primeira');
});
test('git com o fim de linha do Windows (autocrlf): pelo .zip do código, o arquivo que o git converteu não vira "mudança sua"', (t) => {
  const x = instalacao(t, 'git'), naPasta = (...a) => { const r = spawnSync('git', a, { cwd: x.raiz, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  fs.writeFileSync(path.join(x.origem, 'linhas.txt'), 'um\ndois\n'); x.commitar('primeira', '1.0.1');
  naPasta('config', 'core.autocrlf', 'true'); naPasta('pull', '-q'); // no Windows o git entrega o arquivo com CRLF
  assert.equal(fs.readFileSync(path.join(x.raiz, 'linhas.txt'), 'utf8'), 'um\r\ndois\r\n');
  fs.writeFileSync(path.join(x.origem, 'linhas.txt'), 'um\ndois\ntres\n'); x.commitar('segunda', '1.1.0'); x.publicar('v1.1.0'); fs.mkdirSync(path.join(x.raiz, 'node_modules'));
  const zip = path.join(x.pasta, 'codigo.zip'); fs.writeFileSync(zip, spawnSync('git', ['-c', 'core.autocrlf=false', 'archive', '--format=zip', '--prefix=kaiten-studio-1.1.0/', 'v1.1.0'], { cwd: x.origem, maxBuffer: 64 * 1024 * 1024 }).stdout);
  const r = x.rodar('--zip', zip), u = lerJson(x.dados, 'Kaiten Studio', 'atualizacao', 'ultima.json');
  assert.equal(x.programa(), 'segunda', r.saida); assert.equal(fs.readFileSync(path.join(x.raiz, 'linhas.txt'), 'utf8'), 'um\ndois\ntres\n');
  assert.deepEqual(u.conflitos, [], r.saida); assert.equal(u.pastaMescla, null); assert.doesNotMatch(r.saida, AFIRMA); assert.doesNotMatch(r.saida, NAO_SABE);
});
test('git: depois de atualizar pelo .zip do código, a atualização seguinte pelo git não chama de "mudança sua" o que veio no .zip', (t) => {
  const x = emUso(t, 'git'); fs.writeFileSync(path.join(x.origem, 'novo.txt'), 'arquivo novo da 1.1.0'); x.commitar('segunda', '1.1.1'); x.publicar('v1.1.1');
  x.semAviso(x.rodar('--zip', x.zipDoCodigo('v1.1.1'))); // a pasta clonada recebeu a 1.1.1 pelo .zip
  fs.writeFileSync(path.join(x.origem, 'novo.txt'), 'arquivo novo, mudado na 1.2.0'); x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0');
  const r = x.rodar('--agora'); assert.equal(x.programa(), 'terceira', r.saida); assert.equal(fs.readFileSync(path.join(x.raiz, 'novo.txt'), 'utf8'), 'arquivo novo, mudado na 1.2.0'); x.semAviso(r);
});
test('git: depois de atualizar pelo .zip do código, quem mexeu de verdade continua com o aviso na atualização seguinte pelo git', (t) => {
  const x = emUso(t, 'git'); x.semAviso(x.rodar('--zip', x.zipDoCodigo('v1.1.0')));
  const meu = x.mexer('segunda\nESTILO DA PESSOA'); x.commitar('terceira', '1.2.0'); x.publicar('v1.2.0');
  const r = x.rodar('--agora'); assert.equal(x.programa(), 'terceira', r.saida); x.comAviso(r, meu);
});

// o "Atualizar Kaiten Studio.bat" (--assistente) com a atualização já preparada: só pergunta "Atualizar agora?"
for (const sabe of [true, false])
  test(`Atualizar Kaiten Studio.bat: ${sabe ? 'quem mexeu é mandado ao botão de trazer as mudanças de volta' : 'sem saber de quem é a mudança, não manda ninguém chamar a IA'}`, (t) => {
    const x = emUso(t, 'zip', { etiqueta: sabe }), meu = x.mexer(); if (!sabe) x.env.KAITEN_TESTE_SEM_INTERNET = '1';
    const preparar = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, '--input-type=module', '-e',
      `const AT = await import(${JSON.stringify(pathToFileURL(path.join(x.raiz, 'motor', 'atualizar.mjs')).href)}); await AT.prepararSabendo({ zip: ${JSON.stringify(x.zipDoCodigo('v1.1.0'))}, origem: 'arquivo' });`],
    { cwd: x.raiz, encoding: 'utf8', windowsHide: true, env: { ...process.env, APPDATA: x.dados, KAITEN_TESTE_ORIGEM: x.origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio', ...x.env } });
    assert.equal(preparar.status, 0, preparar.stderr);
    const r = x.rodarCom('s\n', '--assistente'); assert.equal(x.programa(), 'segunda', r.saida);
    if (sabe) { x.comAviso(r, meu); assert.match(r.saida, /Trazer minhas mudanças de volta/); } else x.semSaber(r, meu);
  });

// Quem troca os arquivos é o atualizador da versão que já estava instalada. Até a 3.1.4 ele não anotava se sabia de quem eram as mudanças:
// o programa novo, ao abrir, anota por ele, e só tira o "mudanças suas" quando a versão antiga ficou mesmo sem ter com o que comparar.
test('registro deixado por uma versão antiga: vira "não sei" só quando ela atualizou sem ter com o que comparar', (t) => {
  const x = emUso(t, 'zip'), f = path.join(x.atu, 'ultima.json'), gh = path.join(x.atu, 'base-github.json'), backup = path.join(x.atu, 'backup-1.0.0-para-1.1.0');
  const anotar = (u, base) => {
    gravar(f, u); if (base) gravar(gh, base); else fs.rmSync(gh, { force: true });
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `(await import(${JSON.stringify(pathToFileURL(path.join(RAIZ, 'motor', 'atualizar.mjs')).href)})).anotarIncerteza();`], { encoding: 'utf8', windowsHide: true, env: { ...process.env, APPDATA: x.dados } });
    assert.equal(r.status, 0, r.stderr); return lerJson(f).incerto;
  };
  const antigo = (extra = {}, voltar = {}) => ({ de: '1.0.0', para: '1.1.0', em: '2026-01-02T10:00:00.000Z', conflitos: ['programa.txt'], pastaMescla: 'projetos/atualizacao-1.1.0', voltar: { modo: 'zip', raiz: x.raiz, sha: null, backup, ...voltar }, ...extra });
  const base = (extra = {}) => ({ raiz: x.raiz, sha: null, exata: false, em: '2026-01-02T09:59:00.000Z', arquivos: { 'programa.txt': ['0'] }, ...extra });
  assert.equal(anotar(antigo(), null), true, 'a busca no GitHub falhou e nada ficou para comparar');
  assert.equal(anotar(antigo({}, { sha: 'a'.repeat(40) }), base({ sha: 'a'.repeat(40), exata: true })), false, 'comparou com o commit instalado: o aviso de quem mexeu continua');
  assert.equal(anotar(antigo(), base()), true, 'comparou só com os últimos commits: fica "não sei" até o GitHub dizer se o arquivo guardado já foi publicado');
  assert.equal(lerJson(f).conferir, true, 'ficou marcado para perguntar ao GitHub');
  assert.equal(anotar(antigo(), base({ raiz: path.join(x.pasta, 'outra pasta') })), true, 'o que ficou era de outra pasta');
  assert.equal(anotar(antigo(), base({ sha: '0'.repeat(40) })), true, 'o que ficou era de outro commit');
  assert.equal(anotar(antigo(), base({ em: '2026-01-02T10:00:01.000Z' })), true, 'o que ficou foi gravado depois da troca');
  assert.equal(anotar(antigo({}, { modo: 'git' }), null), false, 'pasta com git: o git sabia');
  gravar(path.join(x.raiz, 'motor', 'versoes-anteriores.json'), {}); assert.equal(anotar(antigo(), null), false, 'pacote com a lista dos arquivos'); fs.rmSync(path.join(x.raiz, 'motor', 'versoes-anteriores.json'));
  gravar(path.join(backup, 'motor', 'arquivos.json'), {}); assert.equal(anotar(antigo(), null), false, 'a instalação tinha a lista dos arquivos'); fs.rmSync(backup, { recursive: true });
  assert.equal(anotar(antigo({ incerto: false }), null), false, 'já anotado pelo atualizador: não muda'); assert.equal(lerJson(f).conferir, undefined);
  assert.equal(anotar(antigo({ conflitos: [] }), null), undefined, 'nada guardado: nada a anotar');
});

// O registro antigo que comparou só com os últimos commits do main (pasta baixada como .zip): quem instalou de um commit mais antigo
// recebeu "mudanças suas" sem ter mexido. O programa pergunta ao GitHub se o conteúdo guardado já foi publicado.
test('registro antigo que comparou só com os últimos commits: o aviso e o botão voltam só quando o GitHub diz que nada do que foi guardado é do programa', (t) => {
  const x = emUso(t, 'zip'), f = path.join(x.atu, 'ultima.json'), pasta = 'projetos/atualizacao-1.1.0', seu = (r) => path.join(x.raiz, pasta, 'seu', r);
  const guardar = (arquivos) => {
    fs.rmSync(path.join(x.raiz, pasta), { recursive: true, force: true });
    for (const [r, texto] of Object.entries(arquivos)) { fs.mkdirSync(path.dirname(seu(r)), { recursive: true }); fs.writeFileSync(seu(r), texto); }
    gravar(f, { de: '1.0.0', para: '1.1.0', em: '2026-01-02T10:00:00.000Z', conflitos: Object.keys(arquivos), pastaMescla: pasta, voltar: { modo: 'zip', raiz: x.raiz, sha: null, backup: path.join(x.atu, 'backup-1.0.0-para-1.1.0') } });
    gravar(path.join(x.atu, 'base-github.json'), { raiz: x.raiz, sha: null, exata: false, em: '2026-01-02T09:59:00.000Z', arquivos: { 'programa.txt': ['0'] } });
  };
  const abrir = (env = {}) => { // o que o programa faz ao abrir
    fs.rmSync(path.join(x.pasta, 'consultas.txt'), { force: true });
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, '--input-type=module', '-e',
      `const AT = await import(${JSON.stringify(pathToFileURL(path.join(RAIZ, 'motor', 'atualizar.mjs')).href)}); AT.anotarIncerteza(); await AT.conferirRegistroAntigo();`],
      { encoding: 'utf8', windowsHide: true, env: { ...process.env, APPDATA: x.dados, KAITEN_TESTE_ORIGEM: x.origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio', ...env } });
    assert.equal(r.status, 0, r.stderr); const u = lerJson(f);
    return { incerto: u.incerto, conferir: u.conferir, consultas: fs.existsSync(path.join(x.pasta, 'consultas.txt')) ? x.consultas().length : 0 };
  };
  guardar({ 'programa.txt': 'primeira' }); // igual ao que o programa publicou num commit antigo: alarme falso
  assert.deepEqual(abrir(), { incerto: true, conferir: false, consultas: 1 }, 'o arquivo guardado é do programa: não é mudança da pessoa');
  assert.deepEqual(abrir(), { incerto: true, conferir: false, consultas: 0 }, 'já conferido: não pergunta de novo');
  guardar({ 'programa.txt': 'primeira\nESTILO DA PESSOA' }); // o GitHub nunca teve esse conteúdo
  assert.deepEqual(abrir({ KAITEN_TESTE_CONSULTAS: '0' }), { incerto: true, conferir: true, consultas: 1 }, 'o GitHub recusou: fica "não sei" e tenta de novo na próxima vez que abrir');
  assert.deepEqual(abrir({ KAITEN_TESTE_SEM_INTERNET: '1' }), { incerto: true, conferir: true, consultas: 1 }, 'sem internet: idem');
  assert.deepEqual(abrir(), { incerto: false, conferir: false, consultas: 1 }, 'mudança da pessoa: o aviso e o botão voltam');
  guardar({ 'programa.txt': 'primeira\nESTILO DA PESSOA', 'interface/servidor.mjs': '' }); // um da pessoa e um do programa: não dá para oferecer a IA
  assert.deepEqual(abrir(), { incerto: true, conferir: false, consultas: 2 });
  guardar(Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`motor/velho/${i}.txt`, 'da pessoa ' + i]))); // mais do que o teto de consultas
  assert.deepEqual(abrir(), { incerto: true, conferir: false, consultas: 0 }, 'acima do teto: não pergunta');
});

// O programa anota "abriu" 3 s depois de abrir, e a pergunta ao GitHub sobre o registro antigo pode demorar mais do que isso:
// a resposta não pode apagar o que foi anotado no meio (sem o "abriu", o "Abrir Kaiten Studio.bat" ofereceria voltar de versão).
test('registro antigo: a resposta do GitHub não apaga o "abriu" que o programa anotou enquanto esperava', (t) => {
  const x = emUso(t, 'zip'), f = path.join(x.atu, 'ultima.json'), pasta = 'projetos/atualizacao-1.1.0', seu = path.join(x.raiz, pasta, 'seu', 'programa.txt');
  fs.mkdirSync(path.dirname(seu), { recursive: true }); fs.writeFileSync(seu, 'primeira\nESTILO DA PESSOA'); // o GitHub nunca teve esse conteúdo
  gravar(f, { de: '1.0.0', para: '1.1.0', em: '2026-01-02T10:00:00.000Z', conflitos: ['programa.txt'], pastaMescla: pasta, voltar: { modo: 'zip', raiz: x.raiz, sha: null, backup: path.join(x.atu, 'backup-1.0.0-para-1.1.0') } });
  gravar(path.join(x.atu, 'base-github.json'), { raiz: x.raiz, sha: null, exata: false, em: '2026-01-02T09:59:00.000Z', arquivos: { 'programa.txt': ['0'] } });
  // a pergunta sai, o programa anota que abriu, e só depois a resposta chega
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(RAIZ, 'interface', 'testes', 'github-falso.mjs')).href, '--input-type=module', '-e',
    `const AT = await import(${JSON.stringify(pathToFileURL(path.join(RAIZ, 'motor', 'atualizar.mjs')).href)}); AT.anotarIncerteza(); const resposta = AT.conferirRegistroAntigo(); AT.marcarAberta(); await resposta;`],
  { encoding: 'utf8', windowsHide: true, env: { ...process.env, APPDATA: x.dados, KAITEN_TESTE_ORIGEM: x.origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio' } });
  assert.equal(r.status, 0, r.stderr); const u = lerJson(f);
  assert.equal(x.consultas().length, 1, 'a pergunta ao GitHub foi feita');
  assert.deepEqual({ incerto: u.incerto, conferir: u.conferir }, { incerto: false, conferir: false }, 'a resposta do GitHub foi anotada');
  assert.equal(u.abriu, true, 'a resposta do GitHub apagou o "abriu"');
  assert.equal(u.para, '1.1.0'); assert.deepEqual(u.conflitos, ['programa.txt']);
});
