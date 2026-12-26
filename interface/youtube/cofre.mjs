// Módulo YouTube — cofre de segredos (credenciais do Google Cloud e tokens OAuth).
// Usa o DPAPI do Windows (o mesmo cofre que o Chrome/Edge usam para senhas): o arquivo cofre.dat só abre
// na MESMA conta de usuário do Windows; copiado para outro PC/usuário, não abre. Nada fica em texto puro.
// Os dados vão para o PowerShell pela entrada padrão (stdin), nunca pela linha de comando.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pastaDados } from './armazem.mjs';

const ENTROPIA_PADRAO = 'Kaiten Studio-YouTube-v1';
const SCRIPT = (op, ENTROPIA) => `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$entrada = [Console]::In.ReadToEnd().Trim()
$bytes = [Convert]::FromBase64String($entrada)
$ent = [Text.Encoding]::UTF8.GetBytes('${ENTROPIA}')
$escopo = [Security.Cryptography.DataProtectionScope]::CurrentUser
$saida = [Security.Cryptography.ProtectedData]::${op}($bytes, $ent, $escopo)
[Console]::Out.Write([Convert]::ToBase64String($saida))
`;

function dpapi(op, buffer, entropia = ENTROPIA_PADRAO) {
  if (process.platform !== 'win32') return Promise.reject(new Error('O cofre de senhas só funciona no Windows.'));
  return new Promise((ok, falha) => {
    const p = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT(op, entropia)],
      { windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (erro, stdout) => {
        if (erro) return falha(new Error(`Cofre do Windows falhou (${op === 'Protect' ? 'gravar' : 'ler'}).`));
        ok(Buffer.from(String(stdout).trim(), 'base64'));
      });
    p.stdin.end(buffer.toString('base64'));
  });
}

/** Cofre em memória + arquivo cifrado. `cifrar`/`decifrar` trocáveis nos testes.
 *  area/entropia: o mesmo cofre serve a área Instagram (outro arquivo e outra entropia). */
export function criarCofre({ arquivo = path.join(pastaDados(), 'cofre.dat'), area = 'YouTube', entropia = ENTROPIA_PADRAO, cifrar = (b) => dpapi('Protect', b, entropia), decifrar = (b) => dpapi('Unprotect', b, entropia) } = {}) {
  let dados = null;      // { chave: valor } decifrado, só em memória
  let fila = Promise.resolve();

  async function carregar() {
    if (dados) return dados;
    if (!fs.existsSync(arquivo)) return (dados = {});
    try { dados = JSON.parse((await decifrar(fs.readFileSync(arquivo))).toString('utf8')); }
    catch { throw new Error(`Não consegui abrir o cofre da área ${area} (foi criado em outra conta do Windows?). Apague as credenciais em Conexões e cadastre de novo.`); }
    return dados;
  }
  async function salvar() {
    const cifrado = await cifrar(Buffer.from(JSON.stringify(dados), 'utf8'));
    const temp = arquivo + '.parcial';
    fs.writeFileSync(temp, cifrado);
    fs.renameSync(temp, arquivo);
  }
  // gravações em fila (duas ao mesmo tempo não se atropelam)
  const emFila = (fn) => (fila = fila.then(fn, fn));

  return {
    async ler(chave) { return (await carregar())[chave] ?? null; },
    gravar(chave, valor) { return emFila(async () => { await carregar(); dados[chave] = valor; await salvar(); }); },
    apagar(chave) { return emFila(async () => { await carregar(); delete dados[chave]; await salvar(); }); },
    /** apaga o cofre inteiro (quando o arquivo é de outra conta e não abre) */
    zerar() { return emFila(async () => { dados = {}; fs.rmSync(arquivo, { force: true }); }); },
  };
}
