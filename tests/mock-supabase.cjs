// Minimaler Supabase-Ersatz (Auth + PostgREST) für lokale Tests.
const http = require('http');
const USERS = { 'ich@example.com': { id: '11111111-1111-1111-1111-111111111111', password: 'geheim123' } };
const db = { categories: [], todos: [], events: [], health_entries: [] };
const KEYS = { categories: ['user_id', 'id'], todos: ['user_id', 'id'], events: ['user_id', 'id'], health_entries: ['user_id', 'date'] };
let requests = 0;

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', '*');
}
function json(res, code, body) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(body === undefined ? '' : JSON.stringify(body)); }
function userFrom(req) { const m = /Bearer tok-(.+)/.exec(req.headers.authorization || ''); return m && Object.values(USERS).some((u) => u.id === m[1]) ? m[1] : null; }
function filters(url) {
  const f = [];
  for (const [k, v] of url.searchParams) if (v.startsWith('eq.')) f.push([k, v.slice(3)]);
  return f;
}

const META = {};
http.createServer((req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x');
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    requests++; if (process.env.LOG) console.log(new Date().toISOString().slice(11,23), req.method, url.pathname + url.search.slice(0, 40));
    // ---- Test-Steuerung ----
    if (url.pathname === '/__state') return json(res, 200, { db, requests, meta: META });
    if (url.pathname === '/__reset') { for (const k in db) db[k] = []; return json(res, 200, {}); }
    // ---- Auth ----
    if (url.pathname === '/auth/v1/token') {
      const { email, password } = JSON.parse(body || '{}');
      const u = USERS[email];
      if (!u || u.password !== password) return json(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      const now = Math.floor(Date.now() / 1000);
      return json(res, 200, { access_token: 'tok-' + u.id, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'ref-' + u.id,
        user: { id: u.id, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: META[u.id] || {}, created_at: new Date().toISOString() } });
    }
    if (url.pathname === '/auth/v1/logout') { res.writeHead(204); return res.end(); }
    if (url.pathname === '/auth/v1/user') {
      const uid = userFrom(req); const email = Object.keys(USERS).find((e) => USERS[e].id === uid);
      if (!uid) return json(res, 401, { msg: 'no' });
      if (req.method === 'PUT') META[uid] = { ...(META[uid] || {}), ...(JSON.parse(body || '{}').data || {}) };
      return json(res, 200, { id: uid, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: META[uid] || {}, created_at: new Date().toISOString() });
    }
    // ---- PostgREST ----
    const m = /^\/rest\/v1\/(\w+)$/.exec(url.pathname);
    if (m && db[m[1]]) {
      const t = m[1]; const uid = userFrom(req);
      if (!uid) return json(res, 401, { message: 'JWT required' });
      const f = filters(url);
      const match = (r) => r.user_id === uid && f.every(([k, v]) => String(r[k]) === v);
      if (req.method === 'GET') {
        const off = Number(url.searchParams.get('offset') || 0); const lim = Number(url.searchParams.get('limit') || 1000);
        return json(res, 200, db[t].filter(match).slice(off, off + lim));
      }
      if (req.method === 'POST') {
        const rows = [].concat(JSON.parse(body));
        for (const row of rows) {
          if (row.user_id !== uid) return json(res, 403, { message: 'new row violates row-level security policy' });
          const k = KEYS[t]; const i = db[t].findIndex((r) => k.every((x) => r[x] === row[x]));
          if (i >= 0) db[t][i] = { ...db[t][i], ...row }; else db[t].push(row);
        }
        res.writeHead(201); return res.end();
      }
      if (req.method === 'DELETE') { db[t] = db[t].filter((r) => !match(r)); res.writeHead(204); return res.end(); }
    }
    json(res, 404, { message: 'not found ' + url.pathname });
  });
}).listen(54321, () => console.log('mock supabase on 54321'));
