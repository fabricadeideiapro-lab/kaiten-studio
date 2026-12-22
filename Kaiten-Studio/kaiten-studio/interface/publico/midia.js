// Kaiten Studio — BANCO DE MÍDIA LIVRE (interface\midia.mjs + motor\midia.mjs)
// Tela do menu (buscar, escolher o vídeo e baixar para materiais\, chaves do Pexels/Pixabay) e a janela BM.escolher()
// que o Editor de cenas abre para trocar a imagem/vídeo de uma cena.
const BM = (() => {
  let bancos = [], janela = null; // janela = { projeto, aoEscolher } quando aberta pelo Editor de cenas
  async function lerJson(r) {
    const t = await r.text();
    try { return JSON.parse(t); }
    catch { throw new Error(r.status === 404 ? 'O programa aberto é de antes desta atualização. Feche o Kaiten Studio (todas as janelas), espere uns segundos e abra de novo.' : (t.trim().slice(0, 200) || 'resposta inválida do programa')); }
  }
  const NOMES = { pexels: 'Pexels', pixabay: 'Pixabay', openverse: 'Openverse', wikimedia: 'Wikimedia' };

  async function carregarBancos() {
    try { bancos = await lerJson(await fetch('/api/midia/bancos')); }
    catch (e) { bancos = []; const c = document.querySelector('#bm-chaves'); if (c) c.innerHTML = '<div class="aviso">' + esc(e.message) + '</div>'; }
    return bancos;
  }

  async function carregarProjetos() {
    try {
      const r = await fetch('/api/projetos');
      const d = await lerJson(r);
      if (Array.isArray(d)) {
        if (typeof PROJETOS !== 'undefined') PROJETOS = d;
        return d;
      }
    } catch {}
    return (typeof PROJETOS !== 'undefined' && Array.isArray(PROJETOS)) ? PROJETOS : [];
  }

  function preencherSelectProjetos(sel, listaProjetos) {
    if (!sel) return;
    const lista = Array.isArray(listaProjetos) ? [...listaProjetos] : [];
    const antes = sel.value;
    const ult = localStorage.getItem('bm-projeto') || '';
    // Vídeos principais primeiro; se só houver cortes/carrossel, ainda mostra para não ficar vazio
    lista.sort((a, b) => {
      const aUlt = a.id === ult ? 1 : 0, bUlt = b.id === ult ? 1 : 0;
      if (aUlt !== bUlt) return bUlt - aUlt;
      const aRest = ['cortes', 'carrossel'].includes(a.tipo) ? 1 : 0;
      const bRest = ['cortes', 'carrossel'].includes(b.tipo) ? 1 : 0;
      return aRest - bRest;
    });
    if (!lista.length) {
      sel.innerHTML = '<option value="">— Nenhum projeto criado ainda —</option>';
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    sel.innerHTML = lista.map((p) => {
      const sufixo = p.tipo === 'cortes' ? ' (cortes)' : p.tipo === 'carrossel' ? ' (carrossel)' : '';
      return `<option value="${esc(p.id)}">${esc(p.titulo || p.id)}${sufixo}</option>`;
    }).join('');
    const alvo = [antes, ult].find((id) => id && lista.some((p) => p.id === id)) || lista[0].id;
    sel.value = alvo;
  }

  // ---------- busca (o mesmo desenho na tela e na janela) ----------
  function montarBusca(raiz, { projetoFixo = null, tipo = 'foto', busca = '', listaProjetos = [] } = {}) {
    raiz.innerHTML = `<div class="bm-busca">
        <input class="campo" data-bm="texto" placeholder="O que você procura? (ex.: praia, dinheiro, cidade à noite) — em inglês costuma achar mais" value="${esc(busca)}">
        <select class="campo" data-bm="tipo"><option value="foto">Fotos</option><option value="video" ${tipo === 'video' ? 'selected' : ''}>Vídeos</option></select>
        <select class="campo" data-bm="orientacao"><option value="qualquer">Qualquer formato</option><option value="vertical">Em pé (9:16)</option><option value="horizontal">Deitado (16:9)</option></select>
        <button class="botao" data-bm="ir">Buscar</button>
      </div>
      ${projetoFixo ? '' : `<div class="bm-destino">
        <label>Baixar para o vídeo: <select class="campo" data-bm="projeto"></select></label>
        <button type="button" class="botao fantasma bm-atualizar-proj" data-bm="atualizar-proj" title="Atualizar lista de vídeos">↻</button>
        <span class="dica" style="margin:0">vai para a pasta <b>materiais</b> do vídeo, com o crédito do autor em <b>materiais\\creditos.txt</b></span>
      </div>`}
      <div class="bm-avisos" data-bm="avisos"></div>
      <div class="bm-grade" data-bm="grade"><p class="dica">${bancos.some((b) => b.precisaChave && !b.ligado) ? 'Sem chave, as fotos vêm do Openverse e do Wikimedia Commons. Para vídeos e mais fotos, cadastre a chave grátis do Pexels ou do Pixabay.' : 'Busque uma palavra para ver fotos e vídeos livres de direitos.'}</p></div>`;
    const $b = (k) => raiz.querySelector(`[data-bm="${k}"]`);
    if (!projetoFixo) {
      const sel = $b('projeto');
      preencherSelectProjetos(sel, listaProjetos);
      sel.onchange = () => { if (sel.value) localStorage.setItem('bm-projeto', sel.value); };
      const btAt = $b('atualizar-proj');
      if (btAt) btAt.onclick = async () => {
        btAt.disabled = true;
        const projs = await carregarProjetos();
        preencherSelectProjetos(sel, projs);
        btAt.disabled = false;
      };
    }
    let itens = [];
    async function ir() {
      const texto = $b('texto').value.trim(); if (!texto) return $b('texto').focus();
      $b('grade').innerHTML = '<p class="dica"><span class="girando"></span> Buscando…</p>'; $b('avisos').innerHTML = '';
      try {
        const r = await fetch('/api/midia/buscar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto, tipo: $b('tipo').value, orientacao: $b('orientacao').value }) });
        const d = await lerJson(r); if (!r.ok) throw new Error(d.erro);
        itens = d.itens;
        $b('avisos').innerHTML = (d.avisos || []).map((a) => `<div class="aviso">${esc(a)}</div>`).join('');
        $b('grade').innerHTML = itens.length ? itens.map((x, k) => `<div class="bm-item" data-k="${k}">
            <div class="bm-img">${x.previa ? `<img src="${esc(x.previa)}" loading="lazy" referrerpolicy="no-referrer" alt="">` : ''}${x.tipo === 'video' ? `<span class="bm-dur">▶ ${Math.round(x.duracao || 0)} s</span>` : ''}<span class="bm-banco">${esc(NOMES[x.banco] || x.banco)}</span></div>
            <div class="bm-info"><span title="${esc(x.descricao || '')}">${esc(x.autor || 'autor desconhecido')} · ${x.largura}×${x.altura}</span><small>${esc(x.licenca)}</small></div>
            <div class="bm-acoes"><button class="botao fantasma" data-baixar="${k}">${janela ? 'Usar nesta cena' : '⬇ Baixar'}</button>${/^https:\/\//.test(x.pagina || '') ? `<a href="${esc(x.pagina)}" target="_blank" rel="noopener noreferrer" title="Abrir a página no site do banco">↗</a>` : ''}</div></div>`).join('')
          : '<p class="dica">Nada encontrado. Tente outras palavras (em inglês costuma achar mais).</p>';
      } catch (e) { $b('grade').innerHTML = `<p class="dica" style="color:var(--vermelho)">${esc(e.message)}</p>`; }
    }
    $b('ir').onclick = ir;
    $b('texto').onkeydown = (e) => { if (e.key === 'Enter') ir(); };
    $b('tipo').onchange = () => { if ($b('texto').value.trim()) ir(); };
    $b('orientacao').onchange = () => { if ($b('texto').value.trim()) ir(); };
    $b('grade').onclick = async (e) => {
      const bt = e.target.closest('[data-baixar]'); if (!bt) return;
      const x = itens[+bt.dataset.baixar], projeto = projetoFixo || $b('projeto')?.value;
      if (!projeto) return alert('Crie um vídeo primeiro (em "Editar novo vídeo" ou "Vídeo animado") e escolha ele no campo "Baixar para o vídeo:".');
      bt.disabled = true; bt.innerHTML = '<span class="girando"></span> Baixando…';
      try {
        const r = await fetch('/api/midia/baixar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projeto, banco: x.banco, id: x.id }) });
        const d = await lerJson(r); if (!r.ok) throw new Error(d.erro);
        bt.innerHTML = '✔ Baixado'; bt.title = d.arquivo; if (!projetoFixo) localStorage.setItem('bm-projeto', projeto);
        if (janela?.aoEscolher) { const f = janela.aoEscolher; fecharJanela(); f(d.arquivo); }
      } catch (err) { bt.disabled = false; bt.textContent = janela ? 'Usar nesta cena' : '⬇ Baixar'; alert('Não deu: ' + err.message); }
    };
    if (busca) ir();
  }

  // ---------- chaves ----------
  function montarChaves(raiz) {
    raiz.innerHTML = bancos.map((b) => `<div class="bm-chave ${b.ligado ? 'ligado' : ''}">
        <div class="bm-chave-topo"><b>${esc(b.nome)}</b><span class="status ${b.ligado ? 'pronto' : 'aguardando'}">${b.ligado ? 'Ligado' : 'Falta a chave'}</span></div>
        <small>${b.tipos.includes('video') ? 'Fotos e vídeos' : 'Só fotos'} · ${esc(b.licenca)}</small>
        ${b.precisaChave ? `<p class="dica" style="margin:6px 0">${esc(b.comoPegar)}</p>
          <div class="bm-chave-linha"><input class="campo" type="password" autocomplete="off" placeholder="${b.chaveFim ? 'cadastrada (' + b.chaveFim + ') — cole outra para trocar' : 'cole a chave aqui'}" data-chave="${b.id}">
          <button class="botao" data-salvar="${b.id}">Testar e salvar</button>${b.chaveFim ? `<button class="botao fantasma" data-apagar="${b.id}" title="Apagar a chave">🗑</button>` : ''}</div>
          <a href="${esc(b.site)}" target="_blank" rel="noopener noreferrer">Abrir o site para pegar a chave ↗</a>` : '<p class="dica" style="margin:6px 0">Não precisa de chave. As licenças variam (Creative Commons): o crédito vai junto no creditos.txt.</p>'}
      </div>`).join('');
    raiz.onclick = async (e) => {
      const sv = e.target.closest('[data-salvar]');
      if (sv) {
        const id = sv.dataset.salvar, chave = raiz.querySelector(`[data-chave="${id}"]`).value.trim();
        if (!chave) return alert('Cole a chave primeiro.');
        sv.disabled = true; sv.innerHTML = '<span class="girando"></span> Testando…';
        const r = await fetch('/api/midia/chave', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ banco: id, chave }) });
        const d = await lerJson(r); sv.disabled = false;
        if (!r.ok) { sv.textContent = 'Testar e salvar'; return alert(d.erro); }
        await abrir();
      }
      const ap = e.target.closest('[data-apagar]');
      if (ap && confirm('Apagar a chave deste banco?')) { await fetch('/api/midia/chave/' + ap.dataset.apagar, { method: 'DELETE' }); await abrir(); }
    };
  }

  async function abrir() {
    const [, listaProjetos] = await Promise.all([carregarBancos(), carregarProjetos()]);
    const busca = document.querySelector('#bm-busca-tela');
    if (!busca.dataset.montada) {
      montarBusca(busca, { listaProjetos });
      busca.dataset.montada = '1';
    } else {
      preencherSelectProjetos(busca.querySelector('[data-bm="projeto"]'), listaProjetos);
    }
    montarChaves(document.querySelector('#bm-chaves'));
  }

  // ---------- janela (Editor de cenas: trocar a imagem/vídeo de uma cena) ----------
  async function escolher({ projeto, tipo = 'foto', busca = '', aoEscolher }) {
    await carregarBancos();
    janela = { projeto, aoEscolher };
    const m = document.querySelector('#m-midia'); m.classList.remove('escondido');
    montarBusca(m.querySelector('.bm-corpo'), { projetoFixo: projeto, tipo, busca });
    m.querySelector('[data-bm="texto"]').focus();
  }
  function fecharJanela() { janela = null; document.querySelector('#m-midia').classList.add('escondido'); }
  document.addEventListener('DOMContentLoaded', () => { const f = document.querySelector('#bm-fechar'); if (f) f.onclick = fecharJanela; });
  if (document.readyState !== 'loading') { const f = document.querySelector('#bm-fechar'); if (f) f.onclick = fecharJanela; }
  return { abrir, escolher };
})();
