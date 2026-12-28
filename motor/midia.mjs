// =====================================================================================
// Kaiten Studio — BANCO DE MÍDIA LIVRE (fotos e vídeos sem direitos autorais, por API oficial)
// Busca em bancos de mídia livre e baixa para materiais\ do vídeo, com o crédito do autor em materiais\creditos.txt.
//   Pexels e Pixabay: precisam de uma chave GRÁTIS do próprio usuário (cadastrada na tela Banco de mídia, guardada no cofre do Windows)
//   Openverse (fotos), Wikimedia Commons (fotos e vídeos), NASA (fotos e vídeos de espaço e ciência) e Internet Archive (vídeos): sem chave
// Nada de IA: só busca em bancos de imagens/vídeos reais. Só o texto buscado vai para o banco (nada do usuário).
//
// Uso (na pasta principal do Kaiten Studio):
//   node motor\midia.mjs --buscar "praia ao pôr do sol" [--tipo foto|video] [--orientacao vertical|horizontal|qualquer]
//                        [--bancos pexels,pixabay,openverse,wikimedia,nasa,archive] [--qtd 8]      → lista numerada dos resultados
//   node motor\midia.mjs --pasta video-X --buscar "..." --baixar 1,3                  → baixa esses números para materiais\
//   node motor\midia.mjs --pasta video-X --buscar "..." --baixar auto [--qtd 2]       → baixa os N primeiros (melhores)
//   node motor\midia.mjs --bancos                                                     → quais bancos estão ligados
// Saída para máquina: uma linha "MIDIA {json}" por arquivo baixado ({ arquivo, banco, autor, licenca, pagina }).
// =====================================================================================
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AGENTE = 'Kaiten Studio/1.0 (editor de video local)';
export const BANCOS = {
  pexels: { nome: 'Pexels', chave: true, tipos: ['foto', 'video'], site: 'https://www.pexels.com/api/', licenca: 'Licença Pexels (uso livre, inclusive comercial)',
    comoPegar: 'Entre em pexels.com/api, crie a conta grátis e clique em "Your API Key". Copie a chave e cole aqui.' },
  pixabay: { nome: 'Pixabay', chave: true, tipos: ['foto', 'video'], site: 'https://pixabay.com/api/docs/', licenca: 'Licença de conteúdo Pixabay (uso livre, inclusive comercial)',
    comoPegar: 'Crie a conta grátis em pixabay.com, abra pixabay.com/api/docs e copie a chave que aparece em "Parameters → key".' },
  openverse: { nome: 'Openverse', chave: false, tipos: ['foto'], site: 'https://openverse.org', licenca: 'Creative Commons (veja o crédito)' },
  wikimedia: { nome: 'Wikimedia Commons', chave: false, tipos: ['foto', 'video'], site: 'https://commons.wikimedia.org', licenca: 'Licença livre (veja o crédito)' },
  nasa: { nome: 'NASA', chave: false, tipos: ['foto', 'video'], site: 'https://images.nasa.gov', licenca: 'Uso livre em geral (NASA)',
    comoPegar: 'Bom para espaço, Terra e ciência (busque em inglês). Não use o logotipo da NASA nem dê a entender que ela apoia o seu vídeo.' },
  archive: { nome: 'Internet Archive', chave: false, tipos: ['video'], site: 'https://archive.org', licenca: 'Domínio público ou Creative Commons (veja o crédito)',
    comoPegar: 'Filmes e gravações antigas. Quem envia o arquivo é que declara a licença: abra a página (↗) e confira antes de postar.' },
};
const MB = 1024 * 1024, MAX_ARQUIVO = 400 * MB;
export const AJUSTES = { esperasWiki: [2000, 4000, 6000] }; // a busca da Wikimedia responde "ocupada" com frequência e costuma voltar em segundos

// ---------- chaves (cofre do Windows: o mesmo DPAPI da área YouTube, outro arquivo) ----------
const pastaMidia = () => { const p = process.env.KAITEN_MIDIA_DADOS || path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'Kaiten Studio', 'midia'); fs.mkdirSync(p, { recursive: true }); return p; };
let cofre = null;
async function oCofre() {
  if (cofre) return cofre;
  const { criarCofre } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'interface', 'youtube', 'cofre.mjs')).href);
  return (cofre = criarCofre({ arquivo: path.join(pastaMidia(), 'cofre.dat'), area: 'Banco de mídia', entropia: 'Kaiten Studio-Midia-v1' }));
}
export async function lerChaves() { const c = await oCofre(); const r = {}; for (const [id, b] of Object.entries(BANCOS)) if (b.chave) r[id] = await c.ler('chave-' + id); return r; }
export async function gravarChave(banco, chave) { if (!BANCOS[banco]?.chave) throw new Error('Esse banco não usa chave.'); await (await oCofre()).gravar('chave-' + banco, String(chave).trim()); }
export async function apagarChave(banco) { await (await oCofre()).apagar('chave-' + banco); }

// ---------- HTTP ----------
async function pegarJson(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': AGENTE, Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(20000) });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('chave recusada'), { chave: true });
  if (r.status === 400) { const t = await r.text().catch(() => ''); if (/key/i.test(t)) throw Object.assign(new Error('chave recusada'), { chave: true }); throw new Error('busca recusada pelo banco'); } // Pixabay: "[ERROR 400] Invalid or missing API key"
  if (r.status === 429) throw Object.assign(new Error('muitas buscas seguidas (espere um minuto)'), { limite: true });
  if (!r.ok) throw new Error(`o banco respondeu ${r.status}`);
  return r.json();
}
// cache de 24 h por busca (o Pixabay pede isso; vale para todos)
function cache(chave, ler) {
  const dir = path.join(pastaMidia(), 'cache'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, crypto.createHash('md5').update(chave).digest('hex') + '.json');
  try { const st = fs.statSync(f); if (Date.now() - st.mtimeMs < 24 * 3600e3) return Promise.resolve(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { }
  return ler().then((d) => { try { fs.writeFileSync(f, JSON.stringify(d)); } catch { } return d; });
}
const semHtml = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/\s+/g, ' ').trim();

// escolhe o arquivo de vídeo mais perto de 1080 no lado menor (sem baixar 4K à toa)
function melhorVideo(arqs) {
  const ok = arqs.filter((a) => a.url && a.w && a.h);
  if (!ok.length) return null;
  const lado = (a) => Math.min(a.w, a.h);
  const bons = ok.filter((a) => lado(a) >= 1000).sort((a, b) => lado(a) - lado(b));
  return bons[0] || ok.sort((a, b) => lado(b) - lado(a))[0];
}

const ladoMenor = (a) => Math.min(a.w || 0, a.h || 0);
const VIDEO_MIN = 700; // lado menor: abaixo disso o vídeo estica demais em 1080p
const noFormato = (orientacao, w, h) => (orientacao === 'vertical' ? h >= w : orientacao === 'horizontal' ? w >= h : true);
// faz fn em vários itens, poucos por vez (sem rajada no banco); o item que falhar vira null
async function emLotes(lista, juntos, fn) {
  const saida = new Array(lista.length).fill(null); let k = 0;
  await Promise.all(Array.from({ length: Math.min(juntos, lista.length) }, async () => { while (k < lista.length) { const i = k++; try { saida[i] = await fn(lista[i]); } catch { } } }));
  return saida.filter(Boolean);
}
async function pedirWiki(url) {
  for (let k = 0; ; k++) {
    const d = await pegarJson(url).catch((e) => { if (!e.limite || k >= AJUSTES.esperasWiki.length) throw e; return { error: { code: 'ratelimited' } }; }); // ~10 buscas por minuto
    if (!d.error) return d;
    const ocupada = /busy|maxlag|ratelimited/i.test(d.error.code || '');
    if (!ocupada) throw new Error(String(d.error.info || 'erro').slice(0, 120));
    if (k >= AJUSTES.esperasWiki.length) throw new Error('a busca deles está ocupada agora (tente de novo daqui a pouco)');
    await new Promise((ok) => setTimeout(ok, AJUSTES.esperasWiki[k]));
  }
}
async function videosDaWiki({ texto, orientacao, qtd }) {
  const d = await pedirWiki(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${Math.min(50, qtd * 2)}&gsrsearch=${encodeURIComponent(texto + ' filetype:video')}`
    + '&prop=videoinfo&viprop=url|size|mime|extmetadata|derivatives&viurlwidth=640');
  return Object.values(d.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => {
    const v = p.videoinfo?.[0]; if (!v?.url || !noFormato(orientacao, v.width, v.height)) return null;
    const dur = +v.duration || 0, md = v.extmetadata || {};
    // as versões WebM que a Wikimedia prepara + o original (o .ogv antigo ninguém toca mais: vira MP4 ao baixar)
    const f = melhorVideo([
      ...(v.derivatives || []).filter((x) => /^video\/(webm|mp4)/.test(x.type || '')).map((x) => ({ url: x.src, w: x.width, h: x.height, bytes: (+x.bandwidth || 0) * dur / 8, ext: /mp4/.test(x.type) ? 'mp4' : 'webm' })),
      { url: v.url, w: v.width, h: v.height, bytes: +v.size || 0, ext: v.mime === 'video/webm' ? 'webm' : v.mime === 'video/mp4' ? 'mp4' : 'ogv' },
    ].filter((x) => ladoMenor(x) >= VIDEO_MIN && x.bytes <= MAX_ARQUIVO));
    return f && { id: String(p.pageid), banco: 'wikimedia', tipo: 'video', previa: v.thumburl || '', url: f.url, largura: f.w, altura: f.h, duracao: dur, tamanho: Math.round(f.bytes),
      autor: semHtml(md.Artist?.value), autorUrl: '', pagina: v.descriptionurl, licenca: semHtml(md.LicenseShortName?.value) || 'licença livre',
      ext: f.ext === 'ogv' ? 'mp4' : f.ext, converter: f.ext === 'ogv', descricao: semHtml(md.ImageDescription?.value).slice(0, 120) || p.title };
  }).filter(Boolean).slice(0, qtd);
}
const enderecoNasa = (u) => String(u || '').replace(/^http:/, 'https:').replace(/ /g, '%20');
const segundosDe = (s) => { const m = String(s || '').match(/^(?:(\d+):)?(\d+):(\d+)/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : parseFloat(s) || 0; }; // "0:01:20" ou "29.5 s"
function licencaDoArchive(u) {
  const m = String(u || '').match(/licenses\/(by(?:-sa)?)\/([\d.]+)/i);
  return m ? `CC ${m[1].toUpperCase()} ${m[2]}` : /publicdomain\/zero/i.test(u) ? 'CC0' : /publicdomain/i.test(u) ? 'Domínio público' : null;
}

// ---------- cada banco → lista no mesmo formato ----------
// { id, banco, tipo, previa, url, largura, altura, duracao, tamanho (bytes, se souber), autor, autorUrl, pagina, licenca, ext, converter (vira MP4 ao baixar) }
const BUSCAR = {
  async pexels({ texto, tipo, orientacao, qtd }, chave) {
    const ori = orientacao === 'vertical' ? '&orientation=portrait' : orientacao === 'horizontal' ? '&orientation=landscape' : '';
    const base = tipo === 'video' ? 'https://api.pexels.com/videos/search' : 'https://api.pexels.com/v1/search';
    const d = await pegarJson(`${base}?query=${encodeURIComponent(texto)}&per_page=${qtd}&locale=pt-BR${ori}`, { Authorization: chave });
    if (tipo === 'video') return (d.videos || []).map((v) => {
      const f = melhorVideo((v.video_files || []).filter((x) => /mp4/.test(x.file_type || 'mp4')).map((x) => ({ url: x.link, w: x.width, h: x.height })));
      return f && { id: String(v.id), banco: 'pexels', tipo: 'video', previa: v.image, url: f.url, largura: f.w, altura: f.h, duracao: v.duration, autor: v.user?.name || '', autorUrl: v.user?.url || '', pagina: v.url, licenca: BANCOS.pexels.licenca, ext: 'mp4' };
    }).filter(Boolean);
    return (d.photos || []).map((p) => ({ id: String(p.id), banco: 'pexels', tipo: 'foto', previa: p.src?.medium, url: p.src?.large2x || p.src?.original, largura: p.width, altura: p.height,
      autor: p.photographer || '', autorUrl: p.photographer_url || '', pagina: p.url, licenca: BANCOS.pexels.licenca, ext: 'jpg', descricao: p.alt || '' }));
  },
  async pixabay({ texto, tipo, orientacao, qtd }, chave) {
    const ori = orientacao === 'vertical' ? '&orientation=vertical' : orientacao === 'horizontal' ? '&orientation=horizontal' : '';
    const n = Math.max(3, Math.min(200, qtd));
    if (tipo === 'video') {
      const d = await pegarJson(`https://pixabay.com/api/videos/?key=${encodeURIComponent(chave)}&q=${encodeURIComponent(texto)}&per_page=${n}&lang=pt&safesearch=true`);
      return (d.hits || []).map((v) => {
        const f = melhorVideo(['large', 'medium', 'small'].map((k) => v.videos?.[k]).filter(Boolean).map((x) => ({ url: x.url, w: x.width, h: x.height })));
        if (!f) return null;
        if (orientacao === 'vertical' && f.w > f.h) return null; if (orientacao === 'horizontal' && f.h > f.w) return null; // a busca de vídeo do Pixabay não filtra
        return { id: String(v.id), banco: 'pixabay', tipo: 'video', previa: v.videos?.medium?.thumbnail || v.videos?.small?.thumbnail || '', url: f.url, largura: f.w, altura: f.h, duracao: v.duration,
          autor: v.user || '', autorUrl: v.user_id ? `https://pixabay.com/users/${v.user}-${v.user_id}/` : '', pagina: v.pageURL, licenca: BANCOS.pixabay.licenca, ext: 'mp4' };
      }).filter(Boolean);
    }
    const d = await pegarJson(`https://pixabay.com/api/?key=${encodeURIComponent(chave)}&q=${encodeURIComponent(texto)}&image_type=photo&per_page=${n}&lang=pt&safesearch=true${ori}`);
    return (d.hits || []).map((p) => ({ id: String(p.id), banco: 'pixabay', tipo: 'foto', previa: p.webformatURL, url: p.largeImageURL, largura: p.imageWidth, altura: p.imageHeight,
      autor: p.user || '', autorUrl: p.user_id ? `https://pixabay.com/users/${p.user}-${p.user_id}/` : '', pagina: p.pageURL, licenca: BANCOS.pixabay.licenca, ext: 'jpg', descricao: p.tags || '' }));
  },
  async openverse({ texto, orientacao, qtd }) {
    // só licenças que deixam usar em vídeo monetizado e modificar (recortar): CC0, PDM, BY, BY-SA
    const ar = orientacao === 'vertical' ? '&aspect_ratio=tall' : orientacao === 'horizontal' ? '&aspect_ratio=wide' : '';
    const d = await pegarJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(texto)}&license_type=commercial,modification&page_size=${Math.min(20, qtd)}&mature=false${ar}`);
    return (d.results || []).filter((p) => p.url).map((p) => ({ id: String(p.id), banco: 'openverse', tipo: 'foto', previa: p.thumbnail || p.url, url: p.url, largura: p.width, altura: p.height,
      autor: p.creator || '', autorUrl: p.creator_url || '', pagina: p.foreign_landing_url || '', licenca: `${String(p.license || '').toUpperCase()} ${p.license_version || ''}`.trim(),
      credito: semHtml(p.attribution), ext: (String(p.filetype || '').replace('jpeg', 'jpg') || path.extname(new URL(p.url).pathname).slice(1) || 'jpg').toLowerCase(), descricao: p.title || '' }));
  },
  async wikimedia({ texto, tipo, orientacao, qtd }) {
    if (tipo === 'video') return videosDaWiki({ texto, orientacao, qtd });
    const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${Math.min(30, qtd * 2)}&gsrsearch=${encodeURIComponent(texto + ' filetype:bitmap')}`
      + '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1920';
    const d = await pedirWiki(u);
    let lista = Object.values(d.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((p) => {
      const ii = p.imageinfo?.[0]; if (!ii || !/^image\/(jpeg|png|webp)/.test(ii.mime)) return null;
      const md = ii.extmetadata || {};
      return { id: String(p.pageid), banco: 'wikimedia', tipo: 'foto', previa: ii.thumburl || ii.url, url: ii.thumburl || ii.url, largura: ii.thumbwidth || ii.width, altura: ii.thumbheight || ii.height,
        autor: semHtml(md.Artist?.value), autorUrl: '', pagina: ii.descriptionurl, licenca: semHtml(md.LicenseShortName?.value) || 'licença livre',
        ext: ii.mime === 'image/png' ? 'png' : ii.mime === 'image/webp' ? 'webp' : 'jpg', descricao: semHtml(md.ImageDescription?.value).slice(0, 120) || p.title };
    }).filter(Boolean);
    if (orientacao === 'vertical') lista = lista.filter((x) => x.altura >= x.largura * 0.9);
    if (orientacao === 'horizontal') lista = lista.filter((x) => x.largura >= x.altura * 0.9);
    return lista.slice(0, qtd);
  },
  async nasa({ texto, tipo, orientacao, qtd }) {
    const d = await pegarJson(`https://images-api.nasa.gov/search?q=${encodeURIComponent(texto)}&media_type=${tipo === 'video' ? 'video' : 'image'}&page_size=${Math.min(40, qtd * 2)}`);
    const itens = (d.collection?.items || []).map((it) => ({ ...(it.data?.[0] || {}), links: it.links || [], href: it.href }))
      .filter((x) => x.nasa_id && !/©|copyright|all rights reserved/i.test(`${x.description || ''} ${x.photographer || ''} ${x.secondary_creator || ''}`)); // foto de terceiros com dono
    const comum = (x) => ({ id: String(x.nasa_id), banco: 'nasa', tipo, previa: enderecoNasa((x.links.find((l) => /~(small|medium)\.jpg$/i.test(l.href)) || x.links.find((l) => l.render === 'image'))?.href),
      autor: x.photographer || x.secondary_creator || `NASA${x.center ? ' / ' + x.center : ''}`, autorUrl: '', pagina: 'https://images.nasa.gov/details/' + encodeURIComponent(x.nasa_id),
      licenca: BANCOS.nasa.licenca, descricao: semHtml(x.title).slice(0, 120) });
    if (tipo !== 'video') return itens.map((x) => {
      const f = melhorVideo(x.links.filter((l) => /\.(jpe?g|png)$/i.test(l.href)).map((l) => ({ url: enderecoNasa(l.href), w: l.width, h: l.height })));
      return f && noFormato(orientacao, f.w, f.h) && { ...comum(x), url: f.url, largura: f.w, altura: f.h, ext: /\.png$/i.test(f.url) ? 'png' : 'jpg' };
    }).filter(Boolean).slice(0, qtd);
    // a busca não diz o tamanho nem a duração do vídeo: estão na lista de arquivos e na ficha de cada um
    return (await emLotes(itens.slice(0, Math.ceil(qtd * 1.4)), 6, async (x) => {
      const arqs = await pegarJson(enderecoNasa(x.href)), ficha = arqs.find((u) => /metadata\.json$/.test(u)), md = ficha ? await pegarJson(enderecoNasa(ficha)) : {};
      const [w, h] = String(md['Composite:ImageSize'] || '').split(/[x ]/).map(Number);
      if (!w || !h || ladoMenor({ w, h }) < VIDEO_MIN || !noFormato(orientacao, w, h)) return null;
      const de = (n) => arqs.find((u) => u.endsWith(`~${n}.mp4`)), url = de('large') || de('medium'); // o original passa de 1 GB
      if (!url) return null;
      const k = Math.min(1, (de('large') ? 1080 : 720) / Math.min(w, h));
      return { ...comum(x), url: enderecoNasa(url), largura: Math.round(w * k), altura: Math.round(h * k), duracao: segundosDe(md['QuickTime:Duration']), ext: 'mp4' };
    })).slice(0, qtd);
  },
  async archive({ texto, orientacao, qtd }) {
    // só domínio público, CC0, CC BY e CC BY-SA (NC e ND ficam de fora); a busca não diz a resolução: ela está na lista de arquivos de cada item
    const limpo = texto.replace(/[^\p{L}\p{N} ]+/gu, ' ').trim(); if (!limpo) return [];
    const q = `(${limpo}) AND mediatype:movies AND (licenseurl:*publicdomain* OR licenseurl:*\\/by\\/* OR licenseurl:*\\/by-sa\\/*)`;
    const d = await pegarJson(`https://archive.org/advancedsearch.php?output=json&rows=40&q=${encodeURIComponent(q)}${['identifier', 'title', 'licenseurl', 'creator'].map((c) => '&fl%5B%5D=' + c).join('')}`);
    return (await emLotes(d.response?.docs || [], 6, async (x) => {
      const licenca = licencaDoArchive(x.licenseurl); if (!licenca) return null;
      const arqs = (await pegarJson(`https://archive.org/metadata/${encodeURIComponent(x.identifier)}/files`)).result || [];
      const f = melhorVideo(arqs.filter((a) => /\.mp4$/i.test(a.name) && !a.private).map((a) => ({ url: `https://archive.org/download/${encodeURIComponent(x.identifier)}/${a.name.split('/').map(encodeURIComponent).join('/')}`,
        w: +a.width, h: +a.height, bytes: +a.size || 0, dur: +a.length || 0 })).filter((a) => ladoMenor(a) >= VIDEO_MIN && a.bytes && a.bytes <= MAX_ARQUIVO && noFormato(orientacao, a.w, a.h)));
      return f && { id: String(x.identifier), banco: 'archive', tipo: 'video', previa: 'https://archive.org/services/img/' + encodeURIComponent(x.identifier), url: f.url, largura: f.w, altura: f.h, duracao: f.dur, tamanho: f.bytes,
        autor: semHtml([].concat(x.creator || []).join(', ')).slice(0, 120), autorUrl: '', pagina: 'https://archive.org/details/' + encodeURIComponent(x.identifier), licenca, ext: 'mp4', descricao: semHtml(x.title).slice(0, 120) };
    })).slice(0, qtd);
  },
};
// NASA e Internet Archive respondem a quase tudo, mesmo fora do assunto deles: ficam depois dos outros (a NASA vem na frente quando o assunto é espaço)
const ESPACO = /\b(nasa|espa[cç]o|espacial|espaciais|foguetes?|astronautas?|planetas?|lua|marte|j[uú]piter|saturno|gal[aá]xias?|nebulosas?|sat[eé]lites?|cometas?|asteroides?|eclipses?|telesc[oó]pios?|sistema solar|universo|space|spacecraft|rockets?|astronauts?|planets?|moon|lunar|mars|jupiter|saturn|galax(y|ies)|nebulae?|satellites?|comets?|asteroids?|telescopes?|solar system|universe|orbit)(?![\p{L}])/iu;
const intercalar = (listas) => { const r = []; for (let k = 0; k < Math.max(0, ...listas.map((l) => l.length)); k++) for (const l of listas) if (l[k]) r.push(l[k]); return r; };

/** busca em vários bancos ao mesmo tempo; intercala os resultados (1º de cada banco, 2º de cada...; NASA e Archive no fim). avisos = bancos que falharam */
export async function buscar({ texto, tipo = 'foto', orientacao = 'qualquer', bancos = null, qtd = 12 } = {}) {
  texto = String(texto || '').trim().slice(0, 100);
  if (!texto) throw new Error('Escreva o que quer buscar.');
  const chaves = await lerChaves().catch(() => ({}));
  const usar = (bancos || Object.keys(BANCOS)).filter((b) => BANCOS[b] && BANCOS[b].tipos.includes(tipo) && (!BANCOS[b].chave || chaves[b]));
  const avisos = [];
  if (!usar.length) return { itens: [], avisos: [tipo === 'video' ? 'Os bancos escolhidos não têm vídeos (ou falta a chave grátis deles).' : 'Os bancos escolhidos não têm fotos (ou falta a chave grátis deles).'], bancos: [] };
  const listas = await Promise.all(usar.map((b) => cache(JSON.stringify([b, texto.toLowerCase(), tipo, orientacao, qtd]), () => BUSCAR[b]({ texto, tipo, orientacao, qtd }, chaves[b]))
    .catch((e) => { avisos.push(`${BANCOS[b].nome}: ${e.chave ? 'a chave foi recusada (confira na tela Banco de mídia)' : e.message}`); return []; })));
  const lista = (b) => listas[usar.indexOf(b)] || [], frente = usar.filter((b) => b !== 'archive' && (b !== 'nasa' || ESPACO.test(texto)));
  if (frente.includes('nasa')) frente.unshift(...frente.splice(frente.indexOf('nasa'), 1));
  const itens = [...intercalar(frente.map(lista)), ...intercalar(usar.filter((b) => !frente.includes(b)).map(lista))];
  return { itens, avisos, bancos: usar };
}
export async function testarChave(banco, chave) {
  try { await BUSCAR[banco]({ texto: 'nature', tipo: 'foto', orientacao: 'qualquer', qtd: 3 }, chave); return { ok: true }; }
  catch (e) { return { ok: false, erro: e.chave ? 'A chave foi recusada: confira se copiou inteira.' : e.message }; }
}

// .ogv (Theora) → MP4, no próprio computador
async function virarMp4(de, para) {
  const { ffmpeg } = await import('./dependencias.mjs'), programa = ffmpeg();
  await new Promise((ok, falha) => {
    const p = spawn(programa, ['-y', '-loglevel', 'error', '-i', de, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:a', 'aac', '-movflags', '+faststart', para], { windowsHide: true, stdio: 'ignore' });
    p.on('error', falha); p.on('close', (c) => (c === 0 ? ok() : falha(new Error('não consegui converter o vídeo para MP4'))));
  });
}

/** baixa um resultado para <pasta>\materiais\ e anota o crédito; devolve o caminho relativo ("materiais/pexels-123.jpg") */
export async function baixar(item, pasta) {
  if (!item?.url || !BANCOS[item.banco]) throw new Error('Resultado inválido.');
  const u = new URL(item.url);
  if (u.protocol !== 'https:') throw new Error('Endereço inválido.');
  const ext = (String(item.ext || '').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg').slice(0, 5);
  // id comprido ou com símbolos (NASA, Archive): o começo + uma marca do id inteiro, para dois arquivos nunca ficarem com o mesmo nome
  const id = String(item.id), limpo = id.replace(/[^\w-]/g, '');
  const nome = `${item.banco}-${limpo === id && id.length <= 40 ? id : limpo.slice(0, 32) + '-' + crypto.createHash('md5').update(id).digest('hex').slice(0, 7)}.${ext}`;
  const dir = path.join(pasta, 'materiais'); fs.mkdirSync(dir, { recursive: true });
  const arq = path.join(dir, nome), rel = 'materiais/' + nome;
  if (!fs.existsSync(arq)) {
    const parcial = `${arq}.${crypto.randomBytes(4).toString('hex')}.parcial`, pronto = parcial + '.mp4';
    try {
      const r = await fetch(u, { headers: { 'User-Agent': AGENTE }, signal: AbortSignal.timeout(15 * 60e3) });
      if (!r.ok) throw new Error(`não consegui baixar (${r.status})`);
      const grande = () => new Error('arquivo grande demais (mais de 400 MB)');
      if ((+r.headers.get('content-length') || 0) > MAX_ARQUIVO) { await r.body?.cancel().catch(() => {}); throw grande(); }
      let lido = 0; // direto para o disco (sem guardar o vídeo inteiro na memória)
      await pipeline(r.body, async function* (partes) { for await (const p of partes) { lido += p.length; if (lido > MAX_ARQUIVO) throw grande(); yield p; } }, fs.createWriteStream(parcial));
      if (item.converter) await virarMp4(parcial, pronto);
      fs.renameSync(item.converter ? pronto : parcial, arq);
    } finally { for (const f of [parcial, pronto]) fs.rmSync(f, { force: true }); }
  }
  // crédito (um por arquivo; não repete)
  const cred = path.join(dir, 'creditos.txt'), linha = `${nome} — ${item.credito || `${item.tipo === 'video' ? 'Vídeo' : 'Foto'} de ${item.autor || 'autor desconhecido'} (${BANCOS[item.banco].nome})`} · ${item.licenca} · ${item.pagina || ''}`.trim();
  const atual = fs.existsSync(cred) ? fs.readFileSync(cred, 'utf8') : '# Créditos das imagens e vídeos baixados dos bancos de mídia livre (coloque na descrição do vídeo quando a licença pedir)\n';
  if (!atual.includes(nome + ' —')) fs.writeFileSync(cred, atual + linha + '\n');
  return { arquivo: rel, banco: item.banco, autor: item.autor, licenca: item.licenca, pagina: item.pagina };
}

// ---------- linha de comando ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
  const tem = (n) => process.argv.includes('--' + n);
  try {
    if (tem('bancos') && !arg('buscar')) {
      const ch = await lerChaves().catch(() => ({}));
      for (const [id, b] of Object.entries(BANCOS)) console.log(`${id.padEnd(10)} ${b.nome.padEnd(18)} ${b.chave ? (ch[id] ? 'ligado (chave cadastrada)' : 'DESLIGADO — falta a chave grátis (tela Banco de mídia)') : 'ligado (sem chave)'} · ${b.tipos.join(' e ')}`);
      process.exit(0);
    }
    const texto = arg('buscar');
    if (!texto) { console.log('Uso: node motor\\midia.mjs --buscar "texto" [--tipo foto|video] [--orientacao vertical|horizontal] [--pasta video-X --baixar 1,3|auto]'); process.exit(1); }
    const tipo = arg('tipo', 'foto') === 'video' ? 'video' : 'foto';
    const qtd = Math.max(1, Math.min(30, +arg('qtd', arg('baixar') === 'auto' ? 2 : 8)));
    const { itens, avisos } = await buscar({ texto, tipo, orientacao: arg('orientacao', 'qualquer'), bancos: arg('bancos') ? arg('bancos').split(',') : null, qtd: Math.max(qtd, 6) });
    for (const a of avisos) console.log('Aviso:', a);
    if (!itens.length) { console.log('Nada encontrado. Tente outras palavras (em inglês costuma achar mais).'); process.exit(arg('baixar') ? 1 : 0); }
    if (!arg('baixar')) {
      itens.slice(0, Math.max(qtd, 12)).forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. [${BANCOS[x.banco].nome}] ${x.largura}x${x.altura}${x.duracao ? ` ${Math.round(x.duracao)}s` : ''}${x.tamanho ? ` ${Math.max(1, Math.round(x.tamanho / MB))} MB` : ''} · ${x.autor || '?'} · ${x.licenca}${x.descricao ? ' · ' + x.descricao.slice(0, 70) : ''}`));
      process.exit(0);
    }
    const { resolverPasta } = await import('./dependencias.mjs');
    const pasta = resolverPasta(arg('pasta', '.'));
    if (!fs.existsSync(pasta)) throw new Error('Não achei a pasta ' + pasta);
    const escolha = arg('baixar') === 'auto' ? itens.slice(0, qtd) : arg('baixar').split(',').map((n) => itens[+n - 1]).filter(Boolean);
    for (const it of escolha) { const r = await baixar(it, pasta); console.log(`Baixado: ${r.arquivo} (${BANCOS[it.banco].nome}, ${it.autor || 'autor desconhecido'})`); console.log('MIDIA ' + JSON.stringify(r)); }
  } catch (e) { console.log('Erro: ' + e.message); process.exit(1); }
}
