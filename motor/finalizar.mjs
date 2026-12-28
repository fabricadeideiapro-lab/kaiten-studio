// =====================================================================================
// Kaiten Studio — FINALIZAR: gerar + medir + tirar os quadros + criar o atalho .bat, tudo num comando só (vale para todos os tipos)
//   node motor\finalizar.mjs --pasta video-NOME                 gera o resultado pelo tipo do edicao.json e confere
//   node motor\finalizar.mjs --pasta video-NOME --so 3,4        cortes / carrossel: gera e confere só esses números
//   node motor\finalizar.mjs --pasta video-NOME --so-conferir   não gera: só mede, tira os quadros e cria o atalho se faltar
//   --cada 0.5   um quadro a cada 0,5 s na folha (padrão: 0,75 s; vídeo de mais de 1min30 espalha ~120 quadros pelo vídeo todo)
//
// Faz, nesta ordem (parando no primeiro erro, com código de saída 1):
//   1. o script do tipo: animado.mjs | tutorial.mjs | cortes.mjs | carrossel.mjs | editar.mjs (saída completa em trabalho\finalizar.log;
//      na tela tudo menos as linhas de progresso)
//   2. conferir.mjs e folha.mjs do resultado, ao mesmo tempo (nos cortes, de cada corte)
//   3. o atalho "Editar video do NOME.bat", se a pasta ainda não tiver um (CRLF)
// Quem chama ainda precisa OLHAR as folhas que ele lista: medir não substitui ver.
// =====================================================================================
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RAIZ, exigirFfmpeg, resolverPasta } from './dependencias.mjs';

const MOTOR = path.dirname(fileURLToPath(import.meta.url));
const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
const SCRIPTS = { animado: 'animado.mjs', tutorial: 'tutorial.mjs', cortes: 'cortes.mjs', carrossel: 'carrossel.mjs' };
/** qual script gera o vídeo desta pasta, pelo "tipo" do edicao.json */
export const scriptDe = (cfg) => SCRIPTS[cfg?.tipo] || 'editar.mjs';

/** cria "Editar video do NOME.bat" se a pasta do projeto não tiver nenhum atalho do motor → nome do arquivo criado, ou null */
export function criarAtalho(pasta, cfg) {
  const id = path.basename(pasta);
  if (path.resolve(pasta, '..') !== path.join(RAIZ, 'projetos') || !id.startsWith('video-')) return null; // exemplos e testes têm o atalho deles
  const temAtalho = fs.readdirSync(pasta).some((f) => /\.bat$/i.test(f) && /motor[\\/][\w-]+\.mjs/.test(fs.readFileSync(path.join(pasta, f), 'latin1')));
  if (temAtalho) return null;
  const nome = `Editar video do ${id.slice(6)}.bat`, abrir = { cortes: 'cortes', carrossel: 'carrossel' }[cfg?.tipo] || cfg?.saida || 'video_editado.mp4';
  const linhas = ['@echo off', ...(/[^\x20-\x7e]/.test(id + abrir) ? ['chcp 65001 >nul'] : []), 'cd /d "%~dp0..\\.."', `node motor\\${scriptDe(cfg)} --pasta "${id}"`,
    'if errorlevel 1 (pause & exit /b 1)', `start "" "projetos\\${id}\\${abrir}"`, ''];
  fs.writeFileSync(path.join(pasta, nome), linhas.join('\r\n'), 'utf8');
  return nome;
}

/** de quantos em quantos segundos tirar um quadro: até 1min30 = 0,75 s; mais longo = ~120 quadros (10 folhas) pelo vídeo todo */
export const passoDaFolha = (dur) => (dur <= 90 ? 0.75 : Math.ceil(dur / 120 * 4) / 4);

/** a saída do render sem as linhas de progresso (uma por pedaço de 5 s: num vídeo longo são centenas). Todo o resto, avisos inclusive, passa */
export const semProgresso = (linhas) => linhas.filter((l) => l.trim() && !/^PROGRESSO |pedaço \d+\/\d+ pronto|codificado com|^Gravando com|navegador: |^[\d:]+ \d\/\d /.test(l));

const rodar = (script, args) => new Promise((ok) => {
  const p = spawn(process.execPath, [path.join(MOTOR, script), ...args], { cwd: RAIZ, windowsHide: true });
  let t = ''; p.stdout.on('data', (b) => { t += b.toString('utf8'); }); p.stderr.on('data', (b) => { t += b.toString('utf8'); });
  p.on('error', (e) => ok({ codigo: -1, texto: e.message })); p.on('close', (codigo) => ok({ codigo: codigo ?? -1, texto: t.replace(/\r\n/g, '\n').trimEnd() }));
});
function duracao(arq) {
  return new Promise((ok) => {
    const p = spawn(exigirFfmpeg(), ['-hide_banner', '-i', arq], { windowsHide: true }); let t = ''; p.stderr.on('data', (b) => { t += b; });
    p.on('error', () => ok(0)); p.on('close', () => { const m = t.match(/Duration: (\d+):(\d+):([\d.]+)/); ok(m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0); });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; }, tem = (n) => process.argv.includes('--' + n);
  const PASTA = resolverPasta(arg('pasta') || '.'), TRAB = path.join(PASTA, 'trabalho'), cfg = lerJson(path.join(PASTA, 'edicao.json')), sair = (m) => { console.log(m); process.exit(1); };
  if (!cfg) sair(`Não achei (ou está com erro de escrita) ${path.join(PASTA, 'edicao.json')}.`);
  const script = scriptDe(cfg), nomePasta = PASTA, so = arg('so');
  if (so !== undefined && !['cortes', 'carrossel'].includes(cfg.tipo)) sair('--so só vale para cortes e carrossel.');
  fs.mkdirSync(TRAB, { recursive: true });

  // ---------------- 1. gerar
  if (!tem('so-conferir')) {
    const r = await rodar(script, ['--pasta', nomePasta, ...(so ? ['--so', so] : [])]), linhas = r.texto.split('\n');
    fs.writeFileSync(path.join(TRAB, 'finalizar.log'), r.texto + '\n');
    if (r.codigo !== 0) sair(`O ${script} parou com erro (código ${r.codigo}). As últimas linhas (tudo em trabalho\\finalizar.log):\n${linhas.slice(-30).join('\n')}`);
    const uteis = semProgresso(linhas);
    console.log(`== GERADO (${script})\n${uteis.slice(0, 80).join('\n')}`); if (uteis.length > 80) console.log(`(+${uteis.length - 80} linhas em trabalho\\finalizar.log)`);
  }

  // ---------------- 2. medir e tirar os quadros
  let falhou = false;
  if (cfg.tipo === 'carrossel') {
    const f = path.join(TRAB, 'carrossel-folha.jpg'); if (!fs.existsSync(f)) sair('Não achei a folha do carrossel: gere antes (sem --so-conferir).');
    console.log('\n== OLHE ESTA FOLHA\n' + f);
  } else {
    let alvos = [null]; // null = o vídeo principal
    if (cfg.tipo === 'cortes') {
      const lista = lerJson(path.join(PASTA, 'cortes', 'cortes.json')), todos = Array.isArray(lista) ? lista : lista?.cortes || [], quais = so ? so.split(',').map(Number) : null;
      alvos = fs.existsSync(path.join(PASTA, 'cortes')) ? fs.readdirSync(path.join(PASTA, 'cortes')).filter((f) => /^\d+-.*\.mp4$/i.test(f) && (!quais || quais.includes(parseInt(f, 10)))).sort().map((f) => 'cortes/' + f) : [];
      if (!alvos.length) sair(`Não achei os cortes prontos em ${path.join(PASTA, 'cortes')}${todos.length ? '' : ' (o cortes.json está vazio)'}.`);
    } else if (!fs.existsSync(path.join(PASTA, cfg.saida || 'video_editado.mp4'))) sair('O vídeo pronto não existe: gere antes (sem --so-conferir).');
    const folhas = [], fila = [...alvos], partes = new Map();
    const um = async (a) => {
      const de = a ? ['--de', a] : [], arq = path.join(PASTA, a || cfg.saida || 'video_editado.mp4');
      const cada = arg('cada') || String(a ? 1 : passoDaFolha(await duracao(arq)));
      const [c, f] = await Promise.all([rodar('conferir.mjs', ['--pasta', nomePasta, ...de]), rodar('folha.mjs', ['--pasta', nomePasta, '--de', a || 'final', '--cada', cada])]);
      if (c.codigo !== 0 || f.codigo !== 0) falhou = true;
      partes.set(a, `\n== MEDIDO${a ? ` ${a}` : ''}\n${c.texto}${f.codigo !== 0 ? `\nA folha de quadros falhou: ${f.texto.slice(-600)}` : ''}`);
      folhas.push({ a, cada, texto: f.codigo === 0 ? f.texto : '' });
    };
    await Promise.all(Array.from({ length: Math.min(2, fila.length) }, async () => { while (fila.length) await um(fila.shift()); })); // 2 vídeos por vez
    for (const a of alvos) console.log(partes.get(a));
    folhas.sort((x, y) => alvos.indexOf(x.a) - alvos.indexOf(y.a));
    console.log(`\n== OLHE ESTAS FOLHAS (um quadro a cada ${[...new Set(folhas.map((f) => f.cada))].join(' / ')} s; um instante de perto: node motor\\folha.mjs --pasta ${path.basename(PASTA)} --de ${cfg.tipo === 'cortes' ? 'cortes/NN-titulo.mp4' : 'final'} --t SEG)`);
    console.log(folhas.map((f) => f.texto).filter(Boolean).join('\n'));
  }

  // ---------------- 3. atalho
  const bat = criarAtalho(PASTA, cfg); if (bat) console.log('\nAtalho criado: ' + bat);
  process.exit(falhou ? 1 : 0);
}
