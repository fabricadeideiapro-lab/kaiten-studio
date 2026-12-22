// Kaiten Studio — comportamento do tema: alternância Claro/Escuro (padrão Claro), menu recolhível (lembrado no navegador),
// dica dos ícones no menu recolhido, item ativo sempre visível no menu e paleta "Ir para…" (Ctrl+K).
// Carregado por último (usa $, $$, irPara, YT).
(() => {
  const corpo = document.body;
  const raiz = document.documentElement;
  const sem = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------- alternância de tema Claro (padrão) / Escuro ---------- */
  const botaoTema = $('#alternar-tema');
  const ICO_LUA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  const ICO_SOL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  function aplicarTema(modo) {
    const escuro = modo === 'escuro';
    if (escuro) raiz.setAttribute('data-tema', 'escuro');
    else raiz.removeAttribute('data-tema');
    try { localStorage.setItem('kaiten-tema', escuro ? 'escuro' : 'claro'); } catch {}
    if (botaoTema) {
      botaoTema.innerHTML = escuro ? ICO_SOL : ICO_LUA;
      botaoTema.title = escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro';
      botaoTema.setAttribute('aria-label', botaoTema.title);
    }
  }
  let temaInicial = 'claro';
  try { if (localStorage.getItem('kaiten-tema') === 'escuro') temaInicial = 'escuro'; } catch {}
  aplicarTema(temaInicial);
  if (botaoTema) {
    botaoTema.onclick = () => aplicarTema(raiz.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro');
  }

  /* ---------- menu recolhido (só ícones) ---------- */
  const ehMini = () => corpo.classList.contains('menu-mini');
  const botaoRecolher = $('#lateral-recolher');
  const marcarRecolher = () => { if (botaoRecolher) botaoRecolher.title = ehMini() ? 'Abrir o menu' : 'Recolher o menu (só ícones)'; };
  try { if (localStorage.getItem('kaiten-menu-mini') === '1') corpo.classList.add('menu-mini'); } catch {}
  marcarRecolher();
  if (botaoRecolher) {
    botaoRecolher.onclick = () => {
      corpo.classList.toggle('menu-mini');
      try { localStorage.setItem('kaiten-menu-mini', ehMini() ? '1' : '0'); } catch {}
      marcarRecolher(); dica.classList.add('escondido');
    };
  }

  /* ---------- nome limpo de cada item (sem "NOVO" e contadores) + dica no menu recolhido ---------- */
  const dica = document.createElement('div');
  dica.className = 'dica-menu escondido';
  corpo.append(dica);
  const nomeDo = (b) => { const c = b.cloneNode(true); c.querySelectorAll('.novo, .contador, .selo, svg').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const itens = $$('.menu-item[data-tela]').map((b) => {
    let grupo = '', el = b.previousElementSibling;
    while (el && !el.classList.contains('menu-titulo')) el = el.previousElementSibling;
    if (el) grupo = el.textContent.trim();
    const it = { botao: b, tela: b.dataset.tela, nome: nomeDo(b), grupo, icone: b.querySelector('svg')?.outerHTML || '' };
    b.setAttribute('aria-label', it.nome);
    b.addEventListener('mouseenter', () => {
      if (!ehMini()) return;
      const r = b.getBoundingClientRect();
      dica.textContent = it.nome; dica.style.top = `${r.top + r.height / 2}px`; dica.style.left = `${r.right + 12}px`;
      dica.classList.remove('escondido');
    });
    b.addEventListener('mouseleave', () => dica.classList.add('escondido'));
    return it;
  });

  /* ---------- ao trocar de tela, o item ativo fica visível no menu ---------- */
  const irOriginal = irPara;
  irPara = function (tela) { // eslint-disable-line no-global-assign
    irOriginal(tela);
    const nav = $('#lateral-nav'), it = $('.menu-item.ativo');
    if (nav && it) { const t = it.offsetTop - nav.offsetTop, b = t + it.offsetHeight; if (t < nav.scrollTop) nav.scrollTo({ top: t - 30, behavior: 'smooth' }); else if (b > nav.scrollTop + nav.clientHeight) nav.scrollTo({ top: b - nav.clientHeight + 30, behavior: 'smooth' }); }
  };

  /* ---------- janela do programa (aberto pelo atalho: ?janela=1) ---------- */
  if (new URLSearchParams(location.search).has('janela')) {
    const SES = document.querySelector('meta[name="kaiten-sessao"]')?.content || '';
    let falhas = 0, caixa = null;
    const fechado = (sim) => {
      if (sim && !caixa) {
        caixa = document.createElement('div');
        caixa.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(22,24,29,.88);backdrop-filter:blur(8px);color:#F6F5F1;font:600 18px/1.6 "Plus Jakarta Sans",system-ui,sans-serif;text-align:center;padding:40px';
        caixa.innerHTML = '<div style="max-width:460px;background:#15181E;border:1px solid #252A34;border-radius:16px;padding:32px">O Kaiten Studio foi fechado e esta janela ficou aberta sozinha.<br>Por isso os vídeos não aparecem.<br><br><span style="color:#14B8A6">Feche esta janela e abra de novo pelo atalho Kaiten Studio.</span></div>';
        document.body.appendChild(caixa);
      } else if (!sim && caixa) { caixa.remove(); caixa = null; location.reload(); }
    };
    const sinal = () => fetch('/api/janela/sinal', { method: 'POST', keepalive: true })
      .then((r) => { if (!r.ok) throw 0; falhas = 0; fechado(false); })
      .catch(() => { if (++falhas >= 2 && !window.KAITEN_OFICINA) fechado(true); });
    sinal(); setInterval(sinal, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sinal(); });
    addEventListener('pagehide', () => navigator.sendBeacon('/api/janela/saiu'));
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
      let u; try { u = new URL(a.getAttribute('href'), location.href); } catch { return; }
      if (u.origin === location.origin || !/^https?:$/.test(u.protocol)) return;
      e.preventDefault();
      fetch('/api/abrir-link', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kaiten-Sessao': SES }, body: JSON.stringify({ url: u.href }) });
    }, true);
    document.title = 'Kaiten Studio';
  }

  /* ---------- paleta "Ir para…" (Ctrl+K) ---------- */
  const APELIDOS = {
    novo: 'editar video legenda cortar', cortes: 'clipes shorts podcast live longo', cortesanim: 'cortes animado em pe vertical shorts horizontal blocos desenhar de novo', tutorial: 'gravacao de tela passo a passo',
    lista: 'meus projetos pastas prontos', voz: 'audio narracao ruido limpar', gravar: 'teleprompter microfone gravar voz',
    fontes: 'letras tipografia', sons: 'audio musica musicas efeitos sonoros trilha biblioteca de audio importar som whoosh', transicoes: 'efeitos troca de cena', biblioteca: 'estilo importar exemplo', estilos: 'biblioteca de estilos molde ajustar ajuste variacao modelo',
    roteiro: 'texto ideia script', animado: 'do zero motion explicativo 3d', carrossel: 'instagram post slides imagens feed stories',
    thumb: 'thumbnail capa miniatura youtube imagem', marca: 'brand kit logo cores identidade vinheta abertura encerramento', youtube: 'canal metricas upload seo comentarios',
    atualizacao: 'atualizar versao nova update programa baixar voltar versao anterior',
    ias: 'claude codex antigravity gemini login entrar conta instalar ia assistente trocar testar chave', saude: 'consertar reparar erro problema instalar bibliotecas diagnostico suporte relatorio atalho',
    midia: 'fotos videos imagens b-roll broll banco de imagens pexels pixabay stock livre direitos',
    cenasusuario: 'cenas criadas novas 3d animacao tipo de cena biblioteca',
    perfis: 'perfil perfis canal padrao do canal regras modelo aprovado piloto webcam fixa',
  };
  const ABAS_YT = [['ideias', 'Ideias (achar vídeos que bombaram)'], ['lives', 'Lives (ao vivo, mais assistidas)'], ['painel', 'Painel (métricas)'], ['upload', 'Upload'], ['seo', 'SEO dos vídeos'], ['engajamento', 'Comentários'], ['conexoes', 'Conexões e credenciais']];
  const iconeYt = itens.find((i) => i.tela === 'youtube')?.icone || '';
  const destinos = [
    ...itens.map((i) => ({ ...i, busca: sem(`${i.nome} ${i.grupo} ${APELIDOS[i.tela] || ''}`), ir: () => irPara(i.tela) })),
    ...ABAS_YT.map(([aba, nome]) => ({ nome: `YouTube › ${nome}`, grupo: 'Canais', icone: iconeYt, busca: sem(`youtube ${nome} ${aba}`), ir: () => { irPara('youtube'); setTimeout(() => YT.irAba(aba), 50); } })),
    { nome: 'Alternar tema claro / escuro', grupo: 'Aparência', icone: ICO_SOL, busca: 'tema claro escuro dark light modo aparencia', ir: () => botaoTema && botaoTema.click() },
    { nome: 'Recolher / abrir o menu', grupo: 'Tela', icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h16"/></svg>', busca: 'menu recolher abrir lateral', ir: () => botaoRecolher && botaoRecolher.click() },
  ];
  const caixa = $('#paleta-cmd'), txt = $('#paleta-txt'), lista = $('#paleta-lista');
  let achados = [], sel = 0;
  function desenhar() {
    const q = sem(txt.value).trim().split(/\s+/).filter(Boolean);
    achados = destinos.filter((d) => q.every((p) => d.busca.includes(p)));
    sel = Math.min(sel, Math.max(0, achados.length - 1));
    lista.innerHTML = achados.length
      ? achados.map((d, i) => `<button class="paleta-item ${i === sel ? 'sel' : ''}" data-i="${i}">${d.icone}<span>${esc(d.nome)}</span><small>${esc(d.grupo)}</small></button>`).join('')
      : '<div class="paleta-vazio">Nada encontrado.</div>';
    const s = lista.querySelector('.sel');
    if (s) { if (s.offsetTop < lista.scrollTop) lista.scrollTop = s.offsetTop - 8; else if (s.offsetTop + s.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = s.offsetTop + s.offsetHeight - lista.clientHeight + 8; }
  }
  function abrir() { caixa.classList.remove('escondido'); txt.value = ''; sel = 0; desenhar(); setTimeout(() => txt.focus(), 10); }
  function fechar() { caixa.classList.add('escondido'); }
  function ir(i) { const d = achados[i]; if (!d) return; fechar(); d.ir(); }
  $('#abrir-paleta').onclick = abrir;
  txt.addEventListener('input', () => { sel = 0; desenhar(); });
  txt.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, achados.length); desenhar(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + achados.length) % Math.max(1, achados.length); desenhar(); }
    if (e.key === 'Enter') { e.preventDefault(); ir(sel); }
    if (e.key === 'Escape') { e.preventDefault(); fechar(); }
  });
  lista.addEventListener('click', (e) => { const b = e.target.closest('.paleta-item'); if (b) ir(+b.dataset.i); });
  lista.addEventListener('mousemove', (e) => { const b = e.target.closest('.paleta-item'); if (b && +b.dataset.i !== sel) { sel = +b.dataset.i; desenhar(); } });
  caixa.addEventListener('mousedown', (e) => { if (e.target === caixa) fechar(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); caixa.classList.contains('escondido') ? abrir() : fechar(); }
  });
})();
