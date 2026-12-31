// Telas: todas abrem sem erro, sem as caixas do navegador, rascunho, filtros, envio pela tela e o básico do Vídeo animado.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { abrirPrograma, abrirTela, api, gravar, lerJson, RAIZ, video } from './apoio.mjs';

let prog, tela;
before(async () => {
  prog = await abrirPrograma();
  const nomes = [['receita-de-bolo', 'Receita de bolo', 'animado', true], ['aula-de-ingles', 'Aula de Inglês', 'somente-video', false], ['viagem', 'Viagem', 'somente-video', true]];
  for (const [i, [id, titulo, formato, pronto]] of nomes.entries()) {
    const P = path.join(prog.projetos, 'video-' + id);
    gravar(path.join(P, 'pedido.json'), { titulo, id, formato, videos: [], status: 'aguardando', criadoEm: new Date(Date.UTC(2026, 0, i + 1)).toISOString() });
    if (pronto) video(path.join(P, 'video_editado.mp4'), { seg: 1 });
  }
  tela = await abrirTela(prog);
});
after(async () => { await tela?.nav.close(); await prog?.fechar(); });

test('nenhuma tela usa as caixas do navegador (alert, confirm, prompt)', () => {
  const dir = path.join(RAIZ, 'interface', 'publico');
  for (const f of fs.readdirSync(dir).filter((n) => /\.(js|html)$/.test(n) && n !== 'avisos.js')) {
    const achou = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter((l) => /(^|[^\w.$'"])(alert|confirm|prompt)\(/.test(l));
    assert.deepEqual(achou, [], f);
    // confirmar/perguntar sem "await" vale sempre "sim"
    const sem = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter((l) => /(?<!await )\b(confirmar|perguntar)\(/.test(l) && !/passa por confirmar\(\)/.test(l));
    assert.deepEqual(sem, [], f + ': falta o await');
  }
});

test('todas as telas do menu abrem sem erro, em janela grande e pequena', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros, caixas } = tela, telas = await pag.$$eval('.menu-item[data-tela]', (bs) => bs.map((b) => b.dataset.tela));
  assert.ok(telas.length > 15);
  for (const [w, h] of [[1500, 930], [1000, 700]]) {
    await pag.setViewportSize({ width: w, height: h });
    for (const x of telas) {
      await pag.evaluate((q) => irPara(q), x); await pag.waitForTimeout(120);
      const sobra = await pag.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth; });
      assert.ok(sobra <= 2, `${x} em ${w}px passa ${sobra}px para o lado`);
    }
  }
  await pag.setViewportSize({ width: 1500, height: 930 });
  assert.deepEqual(erros, []); assert.deepEqual(caixas, []);
});

test('recarregar os modelos da IA não repete o seletor de esforço', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const linhas = await tela.pag.evaluate(async () => { for (let i = 0; i < 3; i++) await montarModelos(); return [...document.querySelectorAll('.linha-modelo')].map((l) => [l.querySelectorAll('.sel-esforco').length, l.querySelectorAll('.rot-esforco').length]); });
  assert.ok(linhas.length > 5);
  for (const l of linhas) assert.deepEqual(l, [1, 1]);
});

test('Início: abre primeiro, os cartões levam às telas e mostra os últimos vídeos', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela;
  await pag.reload(); await pag.waitForFunction(() => window.KIT_CONFERIDO && FONTES.length);
  assert.equal(await pag.evaluate(() => document.querySelector('.tela.ativa').id), 'tela-inicio');
  await pag.waitForSelector('.ini-video');
  assert.deepEqual(await pag.$$eval('.ini-video b', (bs) => bs.map((b) => b.textContent)), ['Viagem', 'Aula de Inglês', 'Receita de bolo']);
  for (const x of await pag.$$eval('.ini-cartao', (bs) => bs.map((b) => b.dataset.ir))) {
    await pag.evaluate(() => irPara('inicio')); await pag.click(`.ini-cartao[data-ir="${x}"]`);
    assert.equal(await pag.evaluate(() => document.querySelector('.tela.ativa').id), 'tela-' + x);
  }
  assert.deepEqual(erros, []);
});

test('menu: 7 itens, um grupo aberto por vez e a tela atual abre o grupo dela', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag } = tela, visiveis = () => pag.$$eval('#lateral-nav .menu-item', (bs) => bs.filter((b) => b.getClientRects().length).map((b) => b.getAttribute('aria-label')));
  const abertos = () => pag.$$eval('.menu-grupo[aria-expanded="true"]', (bs) => bs.map((b) => b.dataset.grupo));
  await pag.evaluate(() => irPara('inicio'));
  assert.deepEqual(await visiveis(), ['Início', 'Criar', 'Meus vídeos', 'Áudio', 'Biblioteca', 'Meu canal', 'Configurações']);
  await pag.click('.menu-grupo[data-grupo="audio"]'); assert.deepEqual(await abertos(), ['audio']); assert.equal((await visiveis()).length, 11);
  await pag.click('.menu-grupo[data-grupo="config"]'); assert.deepEqual(await abertos(), ['config']);
  await pag.evaluate(() => irPara('fontes')); assert.deepEqual(await abertos(), ['biblioteca']);
  // toda tela (menos a de Pedido salvo) tem o seu item no menu
  assert.deepEqual(await pag.evaluate(() => [...document.querySelectorAll('.tela')].map((x) => x.id.replace('tela-', '')).filter((x) => x !== 'sucesso' && !document.querySelector(`.menu-item[data-tela="${x}"]`))), []);
});

test('formulários: só o essencial aparece, o rodapé lista o que falta e leva até o campo', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, vis = (s) => pag.evaluate((q) => !!document.querySelector(q).getClientRects().length, s);
  for (const [x, dentro] of [['novo', '#n-musica'], ['animado', '#a-musica'], ['cortes', '#c-layouts'], ['tutorial', '#t-efeitos'], ['carrossel', '#k-visual']]) {
    await pag.evaluate((q) => irPara(q), x); const mais = `#tela-${x} .mais-opcoes`;
    assert.equal(await vis(dentro), false, x + ': aberto de início'); assert.notEqual(await pag.textContent(mais + ' small'), '', x + ': sem resumo');
    await pag.click(mais); assert.equal(await vis(dentro), true, x + ': não abriu'); await pag.click(mais); assert.equal(await vis(dentro), false);
    // o botão de enviar fica na tela mesmo com o formulário no começo
    const r = await pag.evaluate((q) => { document.querySelector('main').scrollTo({ top: 0, behavior: 'instant' }); const b = document.querySelector(`#tela-${q} .enviar`).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }, x);
    assert.ok(r, x + ': botão de enviar fora da tela');
  }
  await pag.evaluate(() => irPara('novo')); const falta = () => pag.$$eval('#tela-novo .falta-item', (bs) => bs.map((b) => b.textContent));
  assert.deepEqual(await falta(), ['nome', 'formato', 'vídeo', 'roteiro']);
  await pag.click('#tela-novo .falta-item:has-text("roteiro")'); assert.equal(await pag.evaluate(() => document.activeElement.id), 'n-roteiro');
  await pag.keyboard.type('Corta o começo'); await pag.click('#n-formato .opcao[data-v="video-narracao"]');
  assert.deepEqual(await falta(), ['nome', 'vídeo', 'narração']);
  await pag.evaluate(() => { N.limpar(); RASC.apagar('novo'); });
  assert.deepEqual(erros, []);
});

test('legenda: resumo no formulário, ajuste na janela e o rascunho guarda', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, jan = '.leg-janela:not(.escondido)';
  await pag.evaluate(() => irPara('novo')); await pag.fill('#n-titulo', 'Com legenda');
  assert.equal(await pag.$(jan), null); await pag.click('#n-legenda .leg-abrir'); await pag.waitForSelector(jan);
  await pag.click(jan + ' .leg-pos .chip:has-text("Meio")'); await pag.keyboard.press('Escape');
  assert.equal(await pag.$(jan), null); assert.match(await pag.textContent('#n-legenda .leg-resumo-txt small'), /Posição: meio/);
  await pag.waitForTimeout(900);
  assert.equal(await pag.evaluate(() => JSON.parse(localStorage.getItem('kaiten-rascunho-novo')).legenda.y), 960);
  await pag.click('#n-legenda .leg-abrir'); await pag.click(jan + ' .leg-ativa .chip[data-v="nao"]'); await pag.click(jan + ' .leg-pronto');
  assert.equal(await pag.textContent('#n-legenda .leg-resumo-txt b'), 'Sem legenda');
  await pag.evaluate(() => { N.limpar(); RASC.apagar('novo'); });
  assert.deepEqual(erros, []);
});

test('Cortes: formato e borda da webcam vão no pedido', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, vis = (q) => pag.evaluate((x) => !!document.querySelector(x).getClientRects().length, q);
  await pag.evaluate(() => irPara('cortes')); await pag.fill('#c-titulo', 'Cam redonda');
  await pag.setInputFiles('#c-soltar + input', video(path.join(prog.raiz, 'live.mp4'), { seg: 2, tam: '640x360' }));
  await pag.click('#tela-cortes .mais-opcoes'); await pag.click('.c-layout[data-v="jogo"]'); assert.equal(await vis('#c-formato-bloco'), false);
  await pag.click('.c-layout[data-v="jogo-cam-canto"]'); assert.equal(await vis('#c-forma'), false);
  await pag.click('#c-formato-cam .chip[data-v="circulo"]'); await pag.waitForFunction(() => document.querySelector('#c-forma').getClientRects().length);
  const f = await pag.evaluate(() => { const b = document.querySelector('#c-forma').getBoundingClientRect(); return b.width / b.height; }); assert.ok(Math.abs(f - 1) < 0.05, 'a marca do redondo tem que ser um círculo: ' + f);
  await pag.uncheck('#c-borda'); await pag.fill('#c-cor-borda', '#ff0000');
  await pag.click('#tela-cortes .enviar'); await pag.waitForSelector('#tela-sucesso.ativa');
  const l = lerJson(prog.projetos, 'video-cam-redonda', 'pedido.json').layout;
  assert.deepEqual([l.tipo, l.formatoCam, l.borda, l.corBorda], ['jogo-cam-canto', 'circulo', false, '#FF0000']);
  fs.rmSync(path.join(prog.projetos, 'video-cam-redonda'), { recursive: true, force: true });
  assert.deepEqual(erros, []);
});

test('Meus vídeos: busca sem acento, filtro, ordem e miniatura', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag } = tela, nomes = () => pag.$$eval('#grade .cartao h3', (hs) => hs.map((h) => h.textContent));
  await pag.evaluate(() => irPara('lista')); await pag.waitForSelector('#grade .cartao');
  assert.deepEqual(await nomes(), ['Viagem', 'Aula de Inglês', 'Receita de bolo']);
  await pag.selectOption('#mv-ordem', 'nome'); assert.deepEqual(await nomes(), ['Aula de Inglês', 'Receita de bolo', 'Viagem']);
  await pag.fill('#mv-busca', 'ingles'); assert.deepEqual(await nomes(), ['Aula de Inglês']);
  await pag.fill('#mv-busca', ''); await pag.selectOption('#mv-status', 'pronto'); assert.deepEqual(await nomes(), ['Receita de bolo', 'Viagem']);
  await pag.selectOption('#mv-tipo', 'animado'); assert.deepEqual(await nomes(), ['Receita de bolo']);
  await pag.waitForFunction(() => document.querySelector('#grade .cartao-mini img')?.naturalWidth > 0);
  await pag.selectOption('#mv-status', 'erro'); await pag.click('#grade .ver-tr'); assert.equal((await nomes()).length, 3);
});

test('Meus vídeos: quando a lista não abre, a tela avisa, guarda a lista que tinha e volta sozinha', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, antes = erros.length;
  const cartoes = () => pag.$$eval('#grade .cartao', (cs) => cs.length), aviso = () => pag.$eval('#grade', (g) => g.textContent);
  const numeroDoMenu = () => pag.$eval('#contador', (c) => { const e = getComputedStyle(c); return [c.textContent, e.display !== 'none' && e.visibility !== 'hidden']; }); // [o que está escrito, se aparece]
  const alturaDoItem = () => pag.$eval('.menu-item[data-tela="lista"]', (b) => b.getBoundingClientRect().height); // o item "Meus vídeos" do menu
  const guardados = () => pag.evaluate(() => Array.isArray(PROJETOS) && PROJETOS.length);
  const opcoes = (s) => pag.$$eval(s + ' option', (os) => os.length);
  const temAviso = () => pag.waitForFunction(() => /Não deu para abrir a lista/.test(document.querySelector('#grade').textContent));
  // o programa responde ao pedido da lista como responde a qualquer erro: código 500 e { erro }
  let modo = 'erro';
  const rota = async (r) => {
    if (modo === 'erro') return r.fulfill({ status: 500, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ erro: "ENOENT: no such file or directory, scandir 'projetos'" }) });
    if (modo === 'vazia') return r.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: '[]' });
    const resp = await r.fetch(), lista = await resp.json();
    if (modo === 'editando') lista[0].status = 'editando'; // um vídeo em andamento: a lista se atualiza sozinha a cada 3 s
    return r.fulfill({ response: resp, json: lista });
  };
  await pag.evaluate(() => { for (const s of ['#mv-busca', '#mv-status', '#mv-tipo']) document.querySelector(s).value = ''; mudarFiltro(); });
  await pag.route('**/api/projetos', rota);
  try {
    // 1) a primeira falha: o erro já está lá quando o programa abre, e a tela nunca teve uma lista boa
    await pag.reload(); await pag.waitForFunction(() => window.KIT_CONFERIDO && FONTES.length);
    await pag.evaluate(() => irPara('lista')); await temAviso();
    assert.match(await aviso(), /Nada foi apagado por causa disso/);
    assert.match(await aviso(), /feche o Kaiten Studio, espere uns segundos e abra de novo/);
    assert.doesNotMatch(await aviso(), /Nenhum vídeo ainda/, 'lista que não abriu não é lista vazia');
    assert.doesNotMatch(await aviso(), /servidor|navegador|\baba\b|ENOENT|scandir/i);
    assert.equal(await pag.$eval('#mv-filtros', (f) => f.classList.contains('escondido')), true);
    assert.deepEqual(await numeroDoMenu(), ['', false], 'enquanto a lista nunca abriu, o menu não mostra número (nem 0)');
    const alturaSemNumero = await alturaDoItem();
    // o Banco de mídia pede a lista quando ainda não tem nenhuma: abre mesmo assim, sem guardar o erro no lugar dela
    await pag.evaluate(() => BM.abrir());
    assert.equal(await guardados(), 0);
    assert.equal(await pag.$eval('#bm-busca-tela', (b) => b.dataset.montada), '1');
    assert.deepEqual(await numeroDoMenu(), ['', false]);
    // lista que abriu e veio vazia é outra coisa: aí sim "Nenhum vídeo ainda" e o 0 no menu
    modo = 'vazia';
    await pag.click('#grade .vazio .ver-tr'); await pag.waitForFunction(() => /Nenhum vídeo ainda/.test(document.querySelector('#grade').textContent));
    assert.deepEqual(await numeroDoMenu(), ['0', true]);
    assert.equal(await alturaDoItem(), alturaSemNumero, 'o item do menu tem a mesma altura sem número e com número: o menu não pula quando o número chega');
    modo = 'normal';
    await pag.evaluate(() => carregarLista()); await pag.waitForSelector('#grade .cartao');
    assert.equal(await cartoes(), 3);
    assert.deepEqual(await numeroDoMenu(), ['3', true]);
    assert.equal(await alturaDoItem(), alturaSemNumero);
    // 2) entrar na tela com o pedido dando erro, já com uma lista boa: o aviso aparece no lugar dos cartões
    await pag.evaluate(() => irPara('inicio'));
    modo = 'erro';
    await pag.evaluate(() => irPara('lista')); await temAviso();
    assert.doesNotMatch(await aviso(), /servidor|navegador|\baba\b|ENOENT|scandir/i);
    assert.equal(await cartoes(), 0);
    assert.equal(await pag.$eval('#mv-filtros', (f) => f.classList.contains('escondido')), true);
    assert.deepEqual(await numeroDoMenu(), ['3', true], 'o número do menu fica como estava');
    assert.equal(await guardados(), 3, 'a lista que já tinha continua guardada');
    // 3) as outras telas que pedem a lista também não trocam a lista boa pela resposta de erro, e abrem com ela
    await pag.evaluate(async () => { await IN.abrir(); await atualizarContador(); });
    assert.equal(await guardados(), 3);
    assert.deepEqual(await numeroDoMenu(), ['3', true]);
    await pag.evaluate(() => TH.abrir()); // Thumbnail: só os vídeos que têm arquivo de vídeo
    assert.equal(await guardados(), 3); assert.equal(await opcoes('#th-projeto'), 3);
    await pag.evaluate(() => GR.abrir()); // Gravar narração
    assert.equal(await guardados(), 3); assert.equal(await opcoes('#g-projeto'), 4);
    await pag.evaluate(async () => { await GV.abrir(); GV.parar(); }); // Gerar voz
    assert.equal(await guardados(), 3); assert.equal(await opcoes('#gv-projeto'), 4);
    await pag.evaluate(() => abrirPecas('video-que-nao-esta-na-lista')); // cortes prontos: pede a lista quando não acha o vídeo nela
    assert.equal(await guardados(), 3);
    // 4) "Tentar de novo" com o pedido funcionando: os cartões voltam
    modo = 'editando';
    await pag.click('#grade .vazio .ver-tr'); await pag.waitForSelector('#grade .cartao');
    assert.equal(await cartoes(), 3);
    assert.equal(await pag.$eval('#mv-filtros', (f) => f.classList.contains('escondido')), false);
    // 5) falha passageira no meio da atualização sozinha: avisa, continua tentando e a lista volta sem ninguém clicar
    modo = 'erro';
    await temAviso();
    modo = 'normal';
    await pag.waitForSelector('#grade .cartao');
    assert.equal(await cartoes(), 3);
    assert.deepEqual(erros.slice(antes), []);
  } finally { await pag.unroute('**/api/projetos', rota); }
});

test('Meus vídeos: "Tentar de novo" vira "Tentando…" no clique, não repete o pedido e a tentativa sozinha não mexe no aviso', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, antes = erros.length, LINK = '#grade .vazio .ver-tr';
  const texto = () => pag.$eval(LINK, (a) => a.textContent), aviso = () => pag.$eval('#grade', (g) => g.textContent);
  const temAviso = () => pag.waitForFunction(() => /Não deu para abrir a lista/.test(document.querySelector('#grade').textContent));
  const alturaDoAviso = () => pag.$eval('#grade .vazio', (v) => v.getBoundingClientRect().height);
  // anota, dentro da tela, cada troca do texto do link, a hora dela e a altura da caixa do aviso (o link é o mesmo enquanto o aviso não sai da tela)
  const vigiar = () => pag.evaluate((q) => {
    const a = document.querySelector(q); window.__sinal = []; window.__vigia?.disconnect();
    window.__vigia = new MutationObserver(() => { if (a.textContent !== window.__sinal.at(-1)?.[0]) window.__sinal.push([a.textContent, performance.now(), a.closest('.vazio')?.getBoundingClientRect().height]); });
    window.__vigia.observe(a, { childList: true, characterData: true, subtree: true });
  }, LINK);
  const sinal = () => pag.evaluate(() => window.__sinal);
  const voltou = () => pag.waitForFunction(() => window.__sinal.length >= 2, null, { timeout: 6000 }).catch(() => {}); // sem o sinal não adianta esperar mais: quem reprova é a conferência de baixo
  let modo = 'normal', soltar = null, chegou = null;
  const pedidos = []; // o que o link dizia quando cada pedido da lista chegou (null = o aviso não estava na tela)
  const rota = async (r) => {
    pedidos.push(await texto().catch(() => null));
    if (modo === 'segura') { chegou(); await new Promise((ok) => { soltar = ok; }); } // o pedido fica sem resposta até o teste soltar
    if (modo === 'erro' || modo === 'segura') return r.fulfill({ status: 500, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ erro: "ENOENT: no such file or directory, scandir 'projetos'" }) });
    const resp = await r.fetch(), lista = await resp.json();
    if (modo === 'editando') lista[0].status = 'editando'; // um vídeo em andamento: a lista se atualiza sozinha a cada 3 s
    return r.fulfill({ response: resp, json: lista });
  };
  await pag.evaluate(() => { for (const s of ['#mv-busca', '#mv-status', '#mv-tipo']) document.querySelector(s).value = ''; mudarFiltro(); });
  await pag.route('**/api/projetos', rota);
  try {
    // o aviso na tela, sem vídeo em andamento: daqui em diante só o clique pede a lista
    await pag.evaluate(() => carregarLista()); // espera a resposta boa chegar: os cartões do teste anterior já estão na tela, e esperar por eles não espera nada
    await pag.evaluate(() => irPara('inicio'));
    modo = 'erro';
    await pag.evaluate(() => irPara('lista')); await temAviso();
    assert.equal(await texto(), 'Tentar de novo');
    // "Tentando…" é mais curto que "Tentar de novo": o teste acha uma largura em que o aviso perderia uma linha com a troca e deixa a caixa nela
    const largura = await pag.$eval('#grade .vazio', (v) => {
      const a = v.querySelector('.ver-tr'), altura = () => v.getBoundingClientRect().height;
      for (let w = 240; w <= 460; w++) { v.style.width = w + 'px'; const antes = altura(); a.textContent = 'Tentando…'; const muda = altura() !== antes; a.textContent = 'Tentar de novo'; if (muda) return w; }
      v.style.width = ''; return 0;
    });
    assert.ok(largura, 'o teste precisa de uma largura em que a troca do texto mudaria a altura do aviso');
    const altura = await alturaDoAviso();
    // 1) clique com a falha continuando e a resposta vindo na hora: o link vira "Tentando…", fica um tempo que dá para ver e volta
    await vigiar(); pedidos.length = 0;
    await pag.click(LINK); await voltou();
    const s = await sinal();
    assert.deepEqual(s.map((x) => x[0]), ['Tentando…', 'Tentar de novo'], 'o clique tem que aparecer no link, mesmo com o aviso saindo igual');
    assert.ok(s[1][1] - s[0][1] >= 700, `"Tentando…" ficou só ${Math.round(s[1][1] - s[0][1])} ms na tela: não dá para ver`);
    const alturas = [s[0][2], s[1][2], await alturaDoAviso()]; // com "Tentando…", na volta e depois
    assert.ok(alturas.every((h) => Math.abs(h - altura) < 0.5), `a caixa do aviso não pode encolher nem crescer com a troca do texto: tinha ${altura} px e ficou com ${alturas.join(', ')}`);
    assert.deepEqual(pedidos, ['Tentando…'], 'um clique = um pedido, feito já com o sinal na tela');
    assert.match(await aviso(), /Não deu para abrir a lista dos seus vídeos agora\. Nada foi apagado por causa disso\./, 'o texto do aviso não muda');
    // 2) com o pedido ainda sem resposta, outros cliques não fazem outro pedido; a resposta de erro chega e o link volta
    modo = 'segura'; pedidos.length = 0;
    const naRota = new Promise((ok) => { chegou = ok; });
    await vigiar();
    await pag.click(LINK); await naRota;
    assert.equal(await texto(), 'Tentando…');
    await pag.click(LINK); await pag.click(LINK); await pag.waitForTimeout(150);
    assert.equal(pedidos.length, 1, 'clicar de novo durante o "Tentando…" não pede a lista outra vez');
    assert.equal(await texto(), 'Tentando…');
    modo = 'erro'; soltar(); await voltou();
    assert.deepEqual((await sinal()).map((x) => x[0]), ['Tentando…', 'Tentar de novo']);
    assert.equal(pedidos.length, 1);
    await temAviso();
    // 3) a lista abre: o pedido sai na hora do clique e os cartões entram assim que a resposta chega, sem esperar o tempo do sinal
    modo = 'editando';
    await vigiar();
    await pag.evaluate(() => {
      performance.clearResourceTimings();
      const g = document.querySelector('#grade');
      window.__cartoes = new Promise((ok) => { const o = new MutationObserver(() => { if (g.querySelector('.cartao')) { o.disconnect(); ok(performance.now()); } }); o.observe(g, { childList: true }); });
    });
    await pag.click(LINK); await pag.waitForSelector('#grade .cartao');
    const tempos = await pag.evaluate(async () => {
      const pedido = performance.getEntriesByType('resource').filter((e) => e.name.endsWith('/api/projetos')).at(-1);
      return { saiu: pedido.startTime - window.__sinal[0][1], entraram: (await window.__cartoes) - pedido.responseEnd };
    });
    assert.ok(tempos.saiu < 300, `o pedido só saiu ${Math.round(tempos.saiu)} ms depois do clique: não pode esperar o sinal terminar`);
    assert.ok(tempos.entraram < 300, `os cartões só entraram ${Math.round(tempos.entraram)} ms depois da resposta: não podem esperar o sinal terminar`);
    // 4) a tentativa sozinha (a cada 3 s, com vídeo em andamento) não mostra "Tentando…": o aviso não pisca
    modo = 'erro';
    await temAviso(); await vigiar(); pedidos.length = 0;
    for (let i = 0; i < 100 && !pedidos.length; i++) await pag.waitForTimeout(100); // espera a próxima tentativa sozinha, já com o aviso na tela
    assert.ok(pedidos.length, 'a tela tem que continuar tentando sozinha');
    assert.deepEqual([...new Set(pedidos)], ['Tentar de novo'], 'na tentativa sozinha o link fica como está');
    await pag.waitForTimeout(300); // dá tempo de a resposta de erro chegar à tela
    assert.deepEqual(await sinal(), [], 'o link não pode piscar a cada tentativa sozinha');
    modo = 'normal';
    await pag.waitForSelector('#grade .cartao');
    assert.equal(await pag.$$eval('#grade .cartao', (cs) => cs.length), 3);
    assert.deepEqual(erros.slice(antes), []);
  } finally {
    soltar?.(); await pag.unroute('**/api/projetos', rota);
    await pag.evaluate(() => { window.__vigia?.disconnect(); delete window.__vigia; delete window.__sinal; delete window.__cartoes; });
  }
});

test('rascunho: volta depois de fechar e some depois de enviar', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela;
  await pag.evaluate(() => irPara('animado'));
  await pag.fill('#a-titulo', 'Meu rascunho'); await pag.fill('#a-roteiro', 'Assunto: rascunho de teste');
  await pag.click('#a-orientacao .opcao[data-v="horizontal"]'); await pag.click('#a-mais'); await pag.click('#a-duracao .chip[data-v="60"]');
  await pag.waitForTimeout(900); await pag.reload();
  await pag.waitForSelector('#tela-animado .rasc-aviso', { state: 'attached', timeout: 10_000 }); await pag.evaluate(() => irPara('animado'));
  assert.equal(await pag.inputValue('#a-titulo'), 'Meu rascunho'); assert.equal(await pag.inputValue('#a-roteiro'), 'Assunto: rascunho de teste');
  assert.equal(await pag.getAttribute('#a-orientacao .opcao.sel', 'data-v'), 'horizontal'); assert.equal(await pag.getAttribute('#a-duracao .chip.sel', 'data-v'), '60');
  await pag.click('#tela-animado .enviar'); await pag.waitForSelector('#tela-sucesso.ativa');
  const ped = lerJson(prog.projetos, 'video-meu-rascunho', 'pedido.json');
  assert.equal(ped.status, 'aguardando'); assert.equal(ped.duracao, '60'); assert.equal(ped.arquivos, undefined);
  assert.equal(await pag.evaluate(() => localStorage.getItem('kaiten-rascunho-animado')), null);
  assert.deepEqual(erros, []);
});

test('Continuar envio: escolhe só o que falta', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag, erros } = tela, A = Buffer.alloc(2000, 'a'), B = Buffer.alloc(2500, 'b');
  const { d } = await api(prog, '/api/projetos', { titulo: 'Parado', formato: 'somente-video', roteiro: 'x', arquivos: [{ tipo: 'video', nome: 'um.mp4', tamanho: 2000 }, { tipo: 'video', nome: 'dois.mp4', tamanho: 2500 }] });
  await fetch(`${prog.url}/api/projetos/${d.id}/arquivo?tipo=video&nome=um.mp4`, { method: 'PUT', body: A });
  await pag.evaluate(() => { irPara('lista'); limparFiltros(); return carregarLista(); });
  await pag.click('#grade .botao:has-text("Continuar envio")'); await pag.waitForSelector('.ev-lista li');
  assert.match(await pag.textContent('#ev-corpo'), /1 de 2 arquivos já chegaram/);
  await pag.setInputFiles('#ev-arquivos', { name: 'outro.mp4', mimeType: 'video/mp4', buffer: A }); assert.match(await pag.textContent('#ev-erro'), /outro\.mp4/);
  await pag.setInputFiles('#ev-arquivos', { name: 'dois.mp4', mimeType: 'video/mp4', buffer: B }); await pag.click('#ev-enviar');
  await pag.waitForSelector('#m-envio', { state: 'hidden' });
  assert.deepEqual([lerJson(prog.projetos, 'video-parado', 'pedido.json')].map((p) => [p.status, p.videos])[0], ['aguardando', ['um.mp4', 'dois.mp4']]);
  assert.deepEqual(erros, []);
});

test('avisos: Esc cancela, o botão leva o verbo e quem apaga fica vermelho', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag } = tela, abrir = (f) => pag.evaluate((x) => { window._r = 'esperando'; (0, eval)(x).then((r) => { window._r = r; }); }, f);
  await abrir('confirmar("Apagar tudo?\\n\\nNão dá para desfazer.")'); await pag.waitForSelector('.aviso-app');
  assert.equal(await pag.textContent('.aviso-app .botao.perigo'), 'Apagar'); await pag.keyboard.press('Escape');
  assert.equal(await pag.evaluate(() => window._r), false);
  await abrir('perguntar("Nome?", "a")'); await pag.fill('.aviso-app .campo', 'novo'); await pag.keyboard.press('Enter');
  assert.equal(await pag.evaluate(() => window._r), 'novo');
});

test('roteiro com banco de mídia: a opção só aparece em narração e animado, vai no pedido e volta com o perfil', async (t) => {
  if (!tela) return t.skip('sem Edge/Chrome');
  const { pag } = tela, visivel = () => pag.isVisible('#r-bloco-broll');
  await pag.evaluate(() => irPara('roteiro'));
  assert.equal(await visivel(), false);
  await pag.click('#r-tipo [data-v="animado"]'); await pag.waitForSelector('#r-bloco-broll:not(.escondido)');
  await pag.click('#r-broll [data-v="documentario"]');
  let corpo = null; await pag.route('**/api/roteiro', (r) => { corpo = r.request().postDataJSON(); return r.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ tipo: 'fim', texto: 'TÍTULO: x' }) + '\n' }); });
  const gerar = async () => { corpo = null; await pag.click('#r-gerar'); await pag.click('#pr-fechar'); return corpo; };
  await pag.fill('#r-ideia', 'O Titanic'); assert.equal((await gerar()).broll, 'documentario');
  await pag.click('#r-tipo [data-v="fala"]'); await pag.waitForSelector('#r-bloco-broll', { state: 'hidden' });
  assert.equal((await gerar()).broll, undefined);
  await pag.unroute('**/api/roteiro');
  const { d } = await api(prog, '/api/roteiro/perfis', { nome: 'Doc', canal: 'História', regras: 'Frases curtas', padroes: { tipo: 'animado', broll: 'documentario' } });
  assert.equal((await api(prog, '/api/roteiro/perfis/' + d.id)).d.padroes.broll, 'documentario');
});

test('roteiro com banco de mídia: pedido à IA certo e linha B-ROLL nunca é falada', async () => {
  const { montarPrompt } = await import('../roteiro-claude.mjs'), { dividir } = await import('../../motor/gerar-voz.mjs'), { lerDialogo, nomesNoRoteiro } = await import('../../motor/personagens.mjs');
  const tem = (tipo, broll) => montarPrompt({ ideia: 'x', tipo, broll }).includes('B-ROLL');
  assert.deepEqual([tem('animado', 'apoio'), tem('narracao', 'documentario'), tem('fala', 'apoio'), tem('animado', 'nao'), tem('animado')], [true, true, false, false, false]);
  const r = 'NARRADOR: O navio partiu de manhã cedo.\nB-ROLL: foto | titanic ship 1912 | o navio no porto\nMARIA: Que navio enorme é esse!';
  assert.deepEqual(nomesNoRoteiro(r).map((p) => p.id), ['narrador', 'maria']);
  assert.ok(!lerDialogo(r, [{ id: 'maria', nome: 'Maria' }]).some((f) => /titanic/i.test(f.txt)));
  assert.ok(!dividir(r).some((f) => /titanic/i.test(f.txt)));
});
