// =====================================================================================
// Kaiten Studio — IMAGENS DE APOIO por cima do vídeo (fotos, prints, logos, cards que o usuário mandou). Usado pelo editar.mjs (e pelo tutorial).
//   edicao.json: "imagens": [{ arquivo, t, ate, modo, x, y, largura, encaixe, borda, som }]   (campos explicados no topo do editar.mjs)
//   prepararImagens()  lê cada imagem, decide tamanho e lugar e grava o PNG já pronto em trabalho\imagens\ (cantos, borda, sombra, fundo borrado)
//   filtrosImagens()   os filtros do ffmpeg que põem esses PNGs no vídeo (entram antes da webcam, da legenda e dos textos que pulam)
// Aceita PNG, JPG (foto de celular sai em pé certo), WEBP, SVG e GIF (só o 1º quadro). Imagem com problema vira aviso: o vídeo sai sem ela.
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAIZ } from './dependencias.mjs';

const EXT = /\.(png|jpe?g|webp|svg|gif)$/i;
const MODOS = ['cheia', 'cartao', 'solta'];
const FOLGA_ZOOM = 1.1; // a imagem de tela cheia é feita um pouco maior: o zoom lento não perde nitidez
const par = (n) => Math.max(2, Math.round(n / 2) * 2);
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
const cobre = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** maior faixa livre na vertical: entre as margens da plataforma, sem encostar na legenda */
export function faixaLivre({ W, H, legY = null, legTam = 92 }) {
  const horizontal = W > H, topo = horizontal ? 60 : 250, base = horizontal ? H - 60 : H - 350;
  if (legY === null) return [topo, base];
  const f = legTam * 0.9 + 20, acima = [topo, Math.min(base, legY - f)], abaixo = [Math.max(topo, legY + f), base];
  return acima[1] - acima[0] >= abaixo[1] - abaixo[0] ? acima : abaixo;
}

/** lista do edicao.json → { itens: [{ png, x, y, w, h, t, ate, modo, som }], avisos }. ocupado: [{ nome, x, y, w, h, t, ate }] (webcam, textos) */
export async function prepararImagens(lista, { pasta, trab, W, H, dur, legY = null, legTam = 92, ocupado = [] }) {
  const itens = [], avisos = [], horizontal = W > H, [topo, base] = faixaLivre({ W, H, legY, legTam });
  const sharp = createRequire(path.join(RAIZ, 'package.json'))('sharp'), dir = path.join(trab, 'imagens');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const [k, c] of lista.entries()) {
    const nome = String(c?.arquivo || ''), onde = `imagem ${k + 1} (${nome || 'sem arquivo'})`, arq = path.resolve(pasta, nome);
    const t = Math.max(0, num(c?.t) ?? 0), ate = Math.min(num(c?.ate) ?? t + 3, dur);
    if (!nome || !arq.startsWith(path.resolve(pasta) + path.sep) || !fs.existsSync(arq)) { avisos.push(`${onde}: não achei o arquivo (caminho a partir da pasta do vídeo, ex.: "materiais/foto.png"); o vídeo sai sem ela.`); continue; }
    if (!EXT.test(nome)) { avisos.push(`${onde}: só PNG, JPG, WEBP, SVG e GIF; o vídeo sai sem ela.`); continue; }
    if (ate - t < 0.2) { avisos.push(`${onde}: tempo inválido (t ${t}, ate ${ate}, vídeo de ${dur.toFixed(1)} s); o vídeo sai sem ela.`); continue; }
    try {
      // .rotate() = a foto do celular em pé; svg desenhado grande para não serrilhar
      const svg = /\.svg$/i.test(nome), abrir = () => sharp(arq, svg ? { density: 300 } : {});
      const { data, info } = await abrir().rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true });
      const iw = info.width, ih = info.height;
      const alfa = await sharp(data).extractChannel(3).resize(64, 64, { fit: 'fill' }).raw().toBuffer();
      const vazada = alfa.filter((a) => a < 128).length > alfa.length * 0.04; // fundo transparente (os cantos redondos de um print não contam)
      if (c.modo && !MODOS.includes(c.modo)) avisos.push(`${onde}: modo "${c.modo}" não existe (use ${MODOS.join(', ')}); foi no automático.`);
      const modo = MODOS.includes(c.modo) ? c.modo : vazada ? 'solta' : 'cartao';
      const png = path.join(dir, `${k + 1}.png`), it = { png, t, ate, modo, som: c.som || null, vol: c.vol };

      if (modo === 'cheia') {
        const cw = par(W * FOLGA_ZOOM), ch = par(H * FOLGA_ZOOM), difere = Math.abs(Math.log((iw / ih) / (W / H))) > 0.3;
        const inteira = c.encaixe ? c.encaixe !== 'cortar' : difere || vazada; // proporção muito diferente: inteira, com fundo borrado
        const fundo = await sharp(data).flatten({ background: '#000000' }).resize(cw, ch, { fit: 'cover' }).toBuffer();
        if (inteira) await sharp(await sharp(fundo).blur(38).modulate({ brightness: 0.6 }).toBuffer()).composite([{ input: await sharp(data).resize(par(cw / 1.06), par(ch / 1.06), { fit: 'inside' }).toBuffer() }]).png({ compressionLevel: 1 }).toFile(png);
        else await sharp(fundo).png({ compressionLevel: 1 }).toFile(png);
        if (Math[inteira ? 'min' : 'max'](W / iw, H / ih) > 1.8 && !svg) avisos.push(`${onde}: imagem pequena (${iw}x${ih}) para a tela cheia, vai ficar borrada (use "modo": "cartao" ou uma maior).`);
        itens.push({ ...it, x: 0, y: 0, w: W, h: H });
        continue;
      }
      // cartão / solta: cabe na largura pedida (% da tela) e na faixa livre
      const largura = Math.min(100, Math.max(5, num(c.largura) ?? (modo === 'solta' ? (horizontal ? 34 : 60) : (horizontal ? 56 : 82))));
      const esc = Math.min(W * largura / 100 / iw, (num(c.y) === null ? base - topo : H * 0.9) * 0.94 / ih), w = par(iw * esc), h = par(ih * esc);
      if (esc > 1.8 && !svg) avisos.push(`${onde}: imagem pequena (${iw}x${ih}), pode ficar borrada (diminua a "largura").`);
      const cx = num(c.x) ?? W / 2, cy = num(c.y) ?? (topo + base) / 2;
      const x = Math.round(Math.max(0, Math.min(W - w, cx - w / 2))), y = Math.round(Math.max(0, Math.min(H - h, cy - h / 2)));
      let m = 0;
      if (modo === 'solta') await sharp(data).resize(w, h, { fit: 'fill' }).png({ compressionLevel: 1 }).toFile(png);
      else {
        // cartão: cantos redondos + borda + sombra (m = espaço em volta para a sombra)
        m = 44; const raio = Math.round(Math.min(w, h) * 0.05) + 8, b = c.borda === false ? 0 : 6, cor = /^#[0-9a-f]{6}$/i.test(c.borda || '') ? c.borda : '#FFFFFF';
        const ret = (l, a, dx, dy, r, extra) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}"><rect x="${dx}" y="${dy}" width="${l - 2 * dx}" height="${a - 2 * dy}" rx="${r}" ${extra}/></svg>`);
        const foto = await sharp(data).resize(w, h, { fit: 'fill' }).flatten({ background: '#FFFFFF' }).ensureAlpha().composite([{ input: ret(w, h, 0, 0, raio, 'fill="#fff"'), blend: 'dest-in' }]).png().toBuffer();
        const sombra = await sharp(ret(w + 2 * m, h + 2 * m, m, m, raio, 'fill="#000" fill-opacity="0.6"')).blur(14).png().toBuffer();
        await sharp({ create: { width: w + 2 * m, height: h + 2 * m, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: sombra, top: 0, left: 0 }, { input: foto, top: m, left: m },
          ...(b ? [{ input: ret(w, h, b / 2, b / 2, raio - b / 2, `fill="none" stroke="${cor}" stroke-width="${b}"`), top: m, left: m }] : [])]).png({ compressionLevel: 1 }).toFile(png);
      }
      const caixa = { x, y, w, h };
      for (const o of ocupado) if (o.t < ate - 0.05 && o.ate > t + 0.05 && cobre(caixa, o) > Math.min(w * h, o.w * o.h) * 0.08)
        avisos.push(`${onde}: ${o.nome} fica por cima dela (imagem em y ${y}–${y + h}, ${o.nome} em y ${Math.round(o.y)}–${Math.round(o.y + o.h)}). Mude o tempo, o "x"/"y" ou a "largura" se cobrir algo importante.`);
      itens.push({ ...it, x, y, w, h, m });
    } catch (e) { avisos.push(`${onde}: não consegui ler a imagem (${String(e.message).split('\n')[0]}); o vídeo sai sem ela.`); }
  }
  // as de tela cheia ficam embaixo dos cartões
  itens.sort((a, b) => (b.modo === 'cheia') - (a.modo === 'cheia') || a.t - b.t);
  return { itens, avisos };
}

/** filtros que põem as imagens por cima de [de] e devolvem em [para]. idx = nº da 1ª entrada (uma por imagem, na ordem) */
export function filtrosImagens(itens, { de, para, idx, W, H, fps }) {
  const f = [], s = (n) => (+n).toFixed(3);
  itens.forEach((im, k) => {
    const d = im.ate - im.t, n = Math.ceil(d * fps) + 1, some = Math.min(0.25, d / 4), entra = im.modo === 'cheia' ? Math.min(0.15, d / 4) : some;
    // um quadro só, repetido enquanto a imagem está na tela (fora dela não custa nada); cores no padrão do vídeo HD (bt709)
    // o centro do corte vai escrito em função do tempo: o crop só conhece o tamanho do 1º quadro e o zoom puxaria para um lado
    const z = `(1+${(FOLGA_ZOOM - 1).toFixed(2)}*min(t/${s(d)},1))`, lado = (n) => `trunc(${n}*${z}/2)*2`;
    const zoom = im.modo === 'cheia' ? `scale=w='${lado(W)}':h='${lado(H)}':eval=frame:flags=bicubic,crop=${W}:${H}:'(${lado(W)}-${W})/2':'(${lado(H)}-${H})/2',` : '';
    f.push(`[${idx + k}:v]settb=1/${fps},trim=end_frame=1,scale=out_color_matrix=bt709:out_range=tv,format=yuva420p,loop=loop=-1:size=1,trim=end_frame=${n},setpts=N,${zoom}`
      + `fade=t=in:st=0:d=${s(entra)}:alpha=1,fade=t=out:st=${s(d - some)}:d=${s(some)}:alpha=1,setpts=PTS+${s(im.t)}/TB[apo${k}]`);
    const m = im.m || 0, sobe = im.modo === 'cheia' ? '' : `+70*exp(-max(t-${s(im.t)},0)*10)`; // cartão e solta sobem e assentam
    f.push(`[${k ? `vap${k}` : de}][apo${k}]overlay=x=${im.x - m}:y='${im.y - m}${sobe}':eof_action=pass:enable='between(t,${s(im.t)},${s(im.ate)})'${k === itens.length - 1 ? `[${para}]` : `[vap${k + 1}]`}`);
  });
  return f;
}
