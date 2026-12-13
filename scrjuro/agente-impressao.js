// Agente local de impressão. Rode no PC onde a impressora está ligada:
//   set URL=https://SEU-SITE.vercel.app   (Windows)   |   export URL=...   (Linux/Mac)
//   set SENHA=sua-senha                   (só se você definiu SENHA na Vercel)
//   node agente-impressao.js
// Ele busca a fila de impressão do site e roda o "Comando" definido em Impressão > Configurações.
const fs = require('fs'), path = require('path'), { exec } = require('child_process');
const URL_ = (process.env.URL || '').replace(/\/$/, ''), SENHA = process.env.SENHA || '';
if (!URL_) { console.log('Defina a variável URL com o endereço do seu site.'); process.exit(1); }
const DIR = path.join(__dirname, 'impressoes'); fs.mkdirSync(DIR, { recursive: true });
const H = { 'Content-Type': 'application/json', 'x-senha': SENHA };
if (typeof fetch !== 'function') { console.log('Seu Node.js é antigo (' + process.version + '). Instale o Node 18 ou mais novo.'); process.exit(1); }
const api = async (p, o = {}) => {
  const r = await fetch(URL_ + '/api/' + p, { headers: H, ...o });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('HTTP ' + r.status + ' - ' + (j.erro || 'erro no servidor') + (r.status === 401 ? ' (confira a variável SENHA)' : ''));
  return j;
};
let vazio = 0;

let ocupado = false; // o Bluetooth só aceita uma impressão por vez
async function ciclo() {
  if (ocupado) return;
  ocupado = true;
  try {
    const fila = await api('fila');
    if (!Array.isArray(fila) || !fila.length) { if (++vazio % 12 === 1) console.log('Conectado em ' + URL_ + ' - fila vazia, aguardando...'); return; }
    vazio = 0; console.log('Recebi ' + fila.length + ' impressao(oes) da fila');
    const cfg = await api('config');
    const cmd = ((cfg.impressao || {}).comando || '').trim();
    for (const j of fila) {
      const png = path.join(DIR, `orc-${j.orcamento_id || 'x'}-${j.id}.png`);
      fs.writeFileSync(png, Buffer.from(String(j.imagem).split(',')[1] || '', 'base64'));
      fs.copyFileSync(png, path.join(DIR, 'ultima.png'));
      let pbm = png.replace(/\.png$/, '.pbm');
      if (j.pbm) { fs.writeFileSync(pbm, Buffer.from(j.pbm, 'base64')); fs.copyFileSync(pbm, path.join(DIR, 'ultima.pbm')); }
      const falha = await new Promise((ok) => {
        if (!cmd) return ok('Sem comando configurado (imagem salva em ' + png + ')');
        const final = cmd.split('{arquivo}').join(`"${png}"`).split('{pbm}').join(`"${pbm}"`);
        console.log('Rodando: ' + final);
        const p = exec(final, { timeout: 90000 }, (e, so, se) => {
          const saida = (String(so) + String(se)).trim();
          if (saida) console.log(saida);
          if (!e) return ok('');
          ok((e.killed ? 'O comando passou de 90s e foi encerrado. ' : '') + (saida || e.message).slice(-300));
        });
        p.stdin.end(); // evita travar se o programa pedir uma resposta no teclado
      });
      console.log(falha ? '✗ #' + j.id + ' ' + falha : '✓ #' + j.id + ' impresso');
      await api(`fila/${j.id}/ok`, { method: 'POST', body: JSON.stringify({ erro: !!falha, motivo: falha }) });
    }
  } catch (e) { console.log('✗ Erro ao falar com o site:', e.message); }
  finally { ocupado = false; }
}
console.log('Agente rodando em ' + URL_ + '. Ctrl+C para parar.');
setInterval(ciclo, 2500);
