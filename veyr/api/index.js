// Uma única função serverless para toda a API (/api/*). Banco: Neon.
const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);
const TABELAS = ['produtos', 'clientes', 'negociacoes', 'orcamentos'];
let pronto = null;

// Cria as tabelas uma única vez. Se duas funções tentarem ao mesmo tempo (o Postgres reclama de
// "duplicate key ... pg_type_typname_nsp_index"), espera um instante e tenta de novo.
function iniciar() {
  if (!pronto) {
    pronto = (async () => {
      for (let t = 0; ; t++) {
        try {
          await sql.query('CREATE TABLE IF NOT EXISTS config (id int PRIMARY KEY, data jsonb NOT NULL DEFAULT \'{}\')');
          for (const tb of [...TABELAS, 'fila']) {
            await sql.query(`CREATE TABLE IF NOT EXISTS ${tb} (id serial PRIMARY KEY, data jsonb NOT NULL, ${tb === 'fila' ? "status text DEFAULT 'pendente'," : ''} criado_em timestamptz DEFAULT now())`);
          }
          return;
        } catch (e) {
          if (t >= 5) throw e;
          await new Promise((r) => setTimeout(r, 400 * (t + 1) + Math.random() * 300));
        }
      }
    })().catch((e) => { pronto = null; throw e; });
  }
  return pronto;
}
const linha = (r) => ({ ...r.data, id: r.id, criado_em: r.criado_em });
const erro = (status, msg) => Object.assign(new Error(msg), { status });

module.exports = async (req, res) => {
  const send = (s, o) => { res.statusCode = s; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
  try {
    if (!process.env.DATABASE_URL) throw erro(500, 'Variável DATABASE_URL não configurada na Vercel.');
    const [, , recurso, id, acao] = new URL(req.url, 'http://x').pathname.split('/');
    const m = req.method;
    const corpo = req.body && typeof req.body === 'object' ? req.body : {};

    // senha de acesso (opcional): defina SENHA na Vercel para proteger o painel
    if (recurso === 'login') {
      const ok = !process.env.SENHA || corpo.senha === process.env.SENHA;
      return send(ok ? 200 : 401, { ok, protegido: !!process.env.SENHA });
    }
    if (process.env.SENHA && req.headers['x-senha'] !== process.env.SENHA) throw erro(401, 'Senha inválida');
    await iniciar();

    if (recurso === 'config') {
      if (m === 'PUT') {
        await sql.query('INSERT INTO config (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = $1', [JSON.stringify(corpo)]);
        return send(200, corpo);
      }
      const r = await sql.query('SELECT data FROM config WHERE id = 1');
      return send(200, r[0] ? r[0].data : {});
    }

    if (recurso === 'fila') { // fila de impressão lida pelo agente local
      if (m === 'GET' && id) {
        const r = await sql.query('SELECT status, data FROM fila WHERE id = $1', [Number(id)]);
        if (!r[0]) throw erro(404, 'Não encontrado');
        return send(200, { status: r[0].status, motivo: r[0].data.motivo || '' });
      }
      if (m === 'GET') return send(200, (await sql.query("SELECT id, data FROM fila WHERE status = 'pendente' ORDER BY id LIMIT 3")).map((r) => ({ id: r.id, ...r.data })));
      if (m === 'POST' && !id) {
        const r = await sql.query('INSERT INTO fila (data) VALUES ($1) RETURNING id', [JSON.stringify(corpo)]);
        return send(201, { id: r[0].id });
      }
      if (m === 'POST' && acao === 'ok') {
        await sql.query("UPDATE fila SET status = $2 WHERE id = $1", [Number(id), corpo.erro ? 'erro' : 'impresso']);
        await sql.query("UPDATE fila SET data = jsonb_build_object('orcamento_id', data->'orcamento_id', 'motivo', $2::text) WHERE id = $1", [Number(id), String(corpo.motivo || '').slice(0, 300)]); // libera espaço
        return send(200, { ok: true });
      }
    }

    if (TABELAS.includes(recurso)) {
      if (m === 'GET' && !id) return send(200, (await sql.query(`SELECT * FROM ${recurso} ORDER BY id DESC LIMIT 2000`)).map(linha));
      if (m === 'POST' && !id) {
        const r = await sql.query(`INSERT INTO ${recurso} (data) VALUES ($1) RETURNING *`, [JSON.stringify(corpo)]);
        return send(201, linha(r[0]));
      }
      if (m === 'PUT' && id) {
        const { id: _i, criado_em: _c, ...dados } = corpo;
        const r = await sql.query(`UPDATE ${recurso} SET data = $2 WHERE id = $1 RETURNING *`, [Number(id), JSON.stringify(dados)]);
        if (!r[0]) throw erro(404, 'Não encontrado');
        return send(200, linha(r[0]));
      }
      if (m === 'DELETE' && id) {
        await sql.query(`DELETE FROM ${recurso} WHERE id = $1`, [Number(id)]);
        return send(200, { ok: true });
      }
    }
    throw erro(404, 'Rota não encontrada');
  } catch (e) {
    send(e.status || 500, { erro: e.message || 'Erro interno' });
  }
};
