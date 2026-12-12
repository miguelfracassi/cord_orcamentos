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
const api = (p, o = {}) => fetch(URL_ + '/api/' + p, { headers: H, ...o }).then((r) => r.json());

async function ciclo() {
  try {
    const fila = await api('fila');
    if (!Array.isArray(fila) || !fila.length) return;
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
        exec(cmd.split('{arquivo}').join(`"${png}"`).split('{pbm}').join(`"${pbm}"`), { timeout: 90000 }, (e, so, se) => ok(e ? String(se || e.message).slice(0, 300) : ''));
      });
      console.log(falha ? '✗ #' + j.id + ' ' + falha : '✓ #' + j.id + ' impresso');
      await api(`fila/${j.id}/ok`, { method: 'POST', body: JSON.stringify({ erro: !!falha }) });
    }
  } catch (e) { console.log('Aguardando conexão…', e.message); }
}
console.log('Agente rodando. Ctrl+C para parar.');
setInterval(ciclo, 2500);
