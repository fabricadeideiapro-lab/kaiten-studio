// "O que mudou" da atualização: a lista é a que foi escrita no texto de cada versão publicada, e não os títulos dos commits
// (que falam de teste e, na pasta baixada sem o commit anotado, eram só o título do commit da etiqueta).
// Vale igual nos três jeitos de instalar, não gasta consulta a mais e não depende da comparação de commits do GitHub.
// GitHub DE MENTIRA (github-falso.mjs): nenhuma consulta de verdade.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RAIZ, lerJson, gravar } from './apoio.mjs';
import * as AT from '../../motor/atualizar.mjs';

// o texto de uma versão do jeito que o GitHub entrega (fim de linha do Windows), no modelo das versões publicadas
const texto = (...itens) => ['## O que mudou', ...itens.map((i) => '- ' + i), '', 'Seus vídeos e projetos não são mexidos na atualização.', '',
  'Esta é uma versão modificada. Os créditos estão em [`licencas/TERCEIROS.txt`](https://github.com/teste/kaiten-studio/blob/main/licencas/TERCEIROS.txt). Licença AGPL-3.0.', ''].join('\r\n');
const NOVA = ['Criar um estilo com o Codex, o Antigravity ou o Gemini não para mais no meio do trabalho.', 'Recarregar os modelos da IA não repete mais o seletor de esforço na tela.'];
const ANTIGA = 'Novidade antiga, da versão que já está instalada.';
const TITULOS = ['Kaiten Studio 1.1.0: criar estilo com o Codex e outras IAs não para mais no meio', 'Os testes não usam mais uma conexão que o programa já fechou', 'O teste dos personagens espera o pedido terminar de ser gravado'];
// só a comparação de commits é recusada, como no limite de consultas do GitHub (entra depois do github-falso.mjs)
const RECUSA = `import fs from 'node:fs'; import path from 'node:path';
const antes = globalThis.fetch, anotar = (e) => fs.appendFileSync(path.join(path.dirname(process.env.KAITEN_TESTE_ORIGEM), 'recusadas.txt'), String(e) + '\\n');
globalThis.fetch = async (e) => { if (!String(e).includes('/compare/')) return antes(e); anotar(e); return new Response(JSON.stringify({ message: 'API rate limit exceeded' }), { status: 403 }); };`;

/**
 * um "GitHub" local e um programa na versão 1.0.0 instalado a partir dele:
 * 'git' = pasta clonada · 'zip' = pasta baixada, sem o commit anotado · 'zip-anotado' = pasta baixada que já se atualizou uma vez pelo programa
 */
function instalacao(t, modo) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kaiten-mudou-')), origem = path.join(pasta, 'origem'), raiz = path.join(pasta, 'Kaiten Studio'), dados = path.join(pasta, 'dados');
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=teste', '-c', 'user.email=teste@localhost', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd: origem, encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
  const versao = (v) => { gravar(path.join(origem, 'package.json'), { name: 'kaiten-studio', version: v, type: 'module' }); gravar(path.join(origem, 'package-lock.json'), { name: 'kaiten-studio', version: v }); };
  const releases = [], atu = path.join(dados, 'Kaiten Studio', 'atualizacao'), copiar = () => fs.cpSync(origem, raiz, { recursive: true, filter: (f) => path.basename(f) !== '.git' });
  fs.writeFileSync(path.join(pasta, 'recusa.mjs'), RECUSA);
  const x = {
    pasta, origem, raiz, atu,
    commitar(titulo, v) { if (v) versao(v); fs.writeFileSync(path.join(origem, 'programa.txt'), titulo); git('add', '-A'); git('commit', '-q', '-m', titulo); },
    publicar(tag, body, extra = {}) { git('tag', '-a', tag, '-m', tag); releases.unshift({ tag_name: tag, draft: false, prerelease: false, body, ...extra }); gravar(path.join(pasta, 'releases.json'), releases); },
    rodar(args, { resposta = '', recusar = false } = {}) { // resposta = o que a pessoa digita; recusar = o GitHub recusa a comparação de commits
      const importar = ['github-falso.mjs', ...(recusar ? ['recusa.mjs'] : [])].flatMap((f) => ['--import', pathToFileURL(f === 'recusa.mjs' ? path.join(pasta, f) : path.join(RAIZ, 'interface', 'testes', f)).href]);
      fs.rmSync(path.join(pasta, 'consultas.txt'), { force: true });
      const r = spawnSync(process.execPath, [...importar, path.join(raiz, 'motor', 'atualizar.mjs'), ...args],
        { cwd: raiz, encoding: 'utf8', input: resposta, timeout: 60_000, windowsHide: true, env: { ...process.env, APPDATA: dados, KAITEN_TESTE_ORIGEM: origem, KAITEN_GIT_ATUALIZACAO: origem, KAITEN_REPO_ATUALIZACAO: 'teste/kaiten-studio' } });
      return { codigo: r.status, saida: r.stdout + r.stderr };
    },
    /** quantas consultas a conferência gastou do limite do GitHub (só as de api.github.com contam) */
    consultas: () => fs.readFileSync(path.join(pasta, 'consultas.txt'), 'utf8').split('\n').filter((l) => l.includes('api.github.com')).length,
    conferida: () => lerJson(atu, 'verificacao.json'),
    ultima: () => lerJson(atu, 'ultima.json'),
    /** a versão nova, com a história igual à da 3.1.2: o commit da novidade e, por cima, dois commits de teste (a etiqueta fica no último) */
    lancar(v = '1.1.0', itens = NOVA, extra = {}) { x.commitar(TITULOS[0].replace('1.1.0', v), v); x.commitar(TITULOS[1]); x.commitar(TITULOS[2]); x.publicar('v' + v, itens && texto(...itens), extra); },
  };
  fs.mkdirSync(path.join(origem, 'interface'), { recursive: true }); fs.mkdirSync(path.join(origem, 'motor'));
  for (const f of ['atualizar.mjs', 'bibliotecas.mjs']) fs.copyFileSync(path.join(RAIZ, 'motor', f), path.join(origem, 'motor', f));
  fs.writeFileSync(path.join(origem, 'interface', 'servidor.mjs'), '');
  gravar(path.join(pasta, 'releases.json'), []);
  git('init', '-q', '-b', 'main'); x.commitar('primeira', '0.9.0');
  if (modo === 'zip-anotado') copiar();
  x.commitar('Kaiten Studio 1.0.0', '1.0.0'); x.publicar('v1.0.0', texto(ANTIGA));
  if (modo === 'git') spawnSync('git', ['-c', 'core.autocrlf=false', 'clone', '-q', origem, raiz]);
  else if (modo === 'zip') copiar();
  else { const r = x.rodar(['--agora', '--sem-npm']); assert.equal(r.codigo, 0, r.saida); assert.match(Object.values(lerJson(atu, 'github.json'))[0], /^[0-9a-f]{40}$/, 'o commit instalado ficou anotado'); }
  assert.equal(lerJson(raiz, 'package.json').version, '1.0.0');
  return x;
}
const semTeste = (lista, onde) => assert.doesNotMatch(lista.join('\n'), /teste/i, `${onde}: frase de teste na lista`);
// o que cada jeito de instalar gasta do limite do GitHub na conferência (o mesmo de antes: o texto da versão já vem na 1ª consulta)
const MODOS = { git: 1, zip: 2, 'zip-anotado': 3 };

for (const [modo, consultas] of Object.entries(MODOS)) {
  test(`${modo}: "O que mudou" traz o que foi escrito na versão publicada, na conferência, na atualização preparada e no registro`, (t) => {
    const x = instalacao(t, modo); x.lancar();
    const v = x.rodar(['--verificar']);
    assert.equal(v.codigo, 0, v.saida);
    assert.deepEqual(x.conferida().novidades, NOVA, 'o que a tela mostra em "Procurar atualização"');
    assert.equal(x.consultas(), consultas, 'consultas gastas na conferência');
    for (const n of NOVA) assert.ok(v.saida.includes('• ' + n), v.saida);
    semTeste([v.saida], 'conferência');
    const r = x.rodar(['--agora', '--sem-npm']);
    assert.equal(r.codigo, 0, r.saida); assert.equal(lerJson(x.raiz, 'package.json').version, '1.1.0');
    assert.match(r.saida, /O que mudou:/);
    for (const n of NOVA) assert.ok(r.saida.includes('• ' + n), r.saida); // o que o "Atualizar Kaiten Studio.bat" mostra antes de trocar
    semTeste([r.saida], 'atualização');
    assert.deepEqual(x.ultima().novidades, NOVA, 'o registro da última atualização');
  });
}

test('pasta baixada: com o GitHub recusando a comparação de commits, a lista continua sendo a da versão publicada', (t) => {
  const x = instalacao(t, 'zip-anotado'); x.lancar();
  const v = x.rodar(['--verificar'], { recusar: true });
  assert.equal(v.codigo, 0, v.saida);
  assert.match(fs.readFileSync(path.join(x.pasta, 'recusadas.txt'), 'utf8'), /\/compare\/[0-9a-f]{40}\.\.\.[0-9a-f]{40}/, 'a comparação foi pedida e recusada');
  assert.equal(x.conferida().disponivel, true);
  assert.deepEqual(x.conferida().novidades, NOVA);
});

for (const modo of Object.keys(MODOS)) {
  test(`${modo}: pulando uma versão, vêm as novidades das duas (a mais nova primeiro) e nunca as da instalada, de rascunho ou de versão de teste`, (t) => {
    const x = instalacao(t, modo); x.lancar();
    x.commitar('rascunho', '1.1.5'); x.publicar('v1.1.5', texto('Rascunho: não era para aparecer.'), { draft: true });
    x.commitar('versão de teste', '1.1.6'); x.publicar('v1.1.6', texto('Versão de teste: não era para aparecer.'), { prerelease: true });
    const DEPOIS = ['A tela "Revisar cortes" abre e funciona de novo.'];
    x.lancar('1.2.0', DEPOIS);
    assert.equal(x.rodar(['--verificar']).codigo, 0);
    assert.equal(x.conferida().versao, '1.2.0');
    assert.deepEqual(x.conferida().novidades, [...DEPOIS, ...NOVA]);
  });
}

test('pasta baixada: lista comprida demais é cortada nos 30 primeiros itens, como já era com os títulos', (t) => {
  const x = instalacao(t, 'zip'), muitos = Array.from({ length: 35 }, (_, i) => `Novidade número ${i + 1}.`); x.lancar('1.1.0', muitos);
  assert.equal(x.rodar(['--verificar']).codigo, 0);
  assert.deepEqual(x.conferida().novidades, muitos.slice(0, 30));
});

test('pasta baixada: o "Atualizar Kaiten Studio.bat" mostra a lista da versão publicada antes de perguntar se baixa', (t) => {
  const x = instalacao(t, 'zip'); x.lancar();
  gravar(path.join(x.raiz, 'motor', 'instalacao.json'), {}); // pasta já instalada (sem isto o assistente acha que é um pacote novo e pede a pasta antiga)
  const r = x.rodar(['--assistente'], { resposta: 'n\n' });
  const oferta = r.saida.slice(r.saida.indexOf('Tem atualização'), r.saida.indexOf('Baixar agora?'));
  assert.match(oferta, /Tem atualização: 1\.1\.0/, r.saida);
  assert.deepEqual(oferta.split('\n').filter((l) => l.includes('•')).map((l) => l.replace(/^\s*•\s*/, '').trim()), NOVA, r.saida);
  assert.equal(lerJson(x.raiz, 'package.json').version, '1.0.0', 'respondeu que não: nada mudou');
});

for (const [modo, esperado] of Object.entries({ git: [...TITULOS].reverse(), zip: [TITULOS[2]], 'zip-anotado': [...TITULOS].reverse() })) {
  test(`${modo}: versão publicada sem lista no texto continua mostrando os títulos dos commits`, (t) => {
    const x = instalacao(t, modo); x.lancar('1.1.0', null, { body: 'Correções.\r\n\r\nSeus vídeos e projetos não são mexidos na atualização.' });
    assert.equal(x.rodar(['--verificar']).codigo, 0);
    assert.deepEqual(x.conferida().novidades, esperado);
  });
}

test('o texto da versão vira lista: só os itens do trecho "O que mudou", sem marcação', () => {
  // os textos das três versões publicadas até hoje, como o GitHub entrega
  const rodape = '\r\n\r\nSeus vídeos e projetos não são mexidos na atualização.\r\n\r\nEsta é uma versão modificada. Os créditos do código de origem estão em [`licencas/TERCEIROS.txt`](https://github.com/fabricadeideiapro-lab/kaiten-studio/blob/main/licencas/TERCEIROS.txt). Licença AGPL-3.0.\r\n';
  const publicadas = {
    '3.1.1': ['O programa não trava mais ao abrir enquanto espera a resposta dos assistentes de IA.', 'Imagens de apoio na edição, mais bancos de mídia e menos gasto da IA.', 'O Codex funciona no Windows.',
      'Antigravity e Gemini trabalham com limites, sem permissão total no computador.', 'Aviso para quem escolhe o Gemini com conta Google pessoal, que o Google desligou.',
      'Se uma versão nova não abrir, o programa oferece voltar para a anterior.', 'O programa só se atualiza por versão publicada.', 'Letras maiores e botões desligados mais fáceis de ler.'],
    '3.1.2': ['Criar um estilo com o Codex, o Antigravity ou o Gemini não para mais no meio do trabalho.', 'Recarregar os modelos da IA não repete mais o seletor de esforço na tela.'],
    '3.1.4': ['A tela "Revisar cortes" abre e funciona de novo, e nada fica por cima do texto.', 'Kit Premium instalado com o programa aberto: o Kaiten avisa, e o botão "Reabrir agora" põe tudo nos menus.',
      '"Reabrir agora" não fecha o programa no meio de um vídeo sendo feito.', 'Quando a lista de vídeos não abre, a tela explica o que houve.', 'A tela Atualizações mostra onde ficam os créditos do programa.'],
  };
  for (const [v, itens] of Object.entries(publicadas)) assert.deepEqual(AT.novidadesDoTexto('## O que mudou\r\n' + itens.map((i) => '- ' + i).join('\r\n') + rodape), itens, v);
  // marcação do GitHub some; o que a pessoa lê fica
  assert.deepEqual(AT.novidadesDoTexto('## O que mudou\n- O botão **Reabrir agora** lê o `kit.json` ([como instalar](https://exemplo.invalid/kit)).\n* Outro  item \n'),
    ['O botão Reabrir agora lê o kit.json (como instalar).', 'Outro  item']);
  // lista de outro trecho não é novidade; sem o título "O que mudou", valem os itens do texto todo
  assert.deepEqual(AT.novidadesDoTexto('# Kaiten Studio 9\n\n## O que mudou\n- Uma novidade.\n\n## Como atualizar\n- Abra o programa.\n- Clique em Atualizar agora.\n'), ['Uma novidade.']);
  assert.deepEqual(AT.novidadesDoTexto('Nesta versão:\n- Uma novidade.\n  - detalhe que não é item da lista\n- Outra.\n'), ['Uma novidade.', 'Outra.']);
  // texto sem lista, vazio ou que não é texto: nenhuma novidade (quem chama cai nos títulos dos commits)
  for (const nada of ['Correções e melhorias.', '', null, undefined, 42, '## O que mudou\n\nNada de lista aqui.', '-sem espaço não é item', '- ']) assert.deepEqual(AT.novidadesDoTexto(nada), [], String(nada));
});
