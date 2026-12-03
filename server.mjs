import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const statuses = ['new', 'working', 'done', 'rejected'];
const fail = (status, message) => Object.assign(new Error(message), { status });
const root = dirname(fileURLToPath(import.meta.url));
export async function createApp(options = {}) {
  const production = options.production ?? process.env.NODE_ENV === 'production';
  const login = options.login ?? process.env.MANAGER_LOGIN ?? process.env.OWNER_EMAIL;
  const password = options.password ?? process.env.MANAGER_PASSWORD ?? process.env.OWNER_PASSWORD;
  if (!login || !password || password.length < 12) throw new Error('Задайте MANAGER_LOGIN и MANAGER_PASSWORD (от 12 символов) либо OWNER_EMAIL и OWNER_PASSWORD.');
  const origin = new URL(options.origin ?? process.env.APP_ORIGIN ?? 'https://online.bloomclub.ru').origin;
  if (production && !origin.startsWith('https://')) throw new Error('Для production требуется HTTPS APP_ORIGIN.');
  const dbPath = options.dbPath ?? process.env.DATABASE_PATH ?? resolve(root, 'data/bloom-online.sqlite');
  if (dbPath !== ':memory:') mkdirSync(dirname(resolve(dbPath)), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS brend_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT, request_key TEXT NOT NULL UNIQUE,
      payload_hash TEXT NOT NULL, created_at TEXT NOT NULL,
      name TEXT NOT NULL, contact TEXT NOT NULL, format TEXT NOT NULL,
      city TEXT NOT NULL, product TEXT NOT NULL, consent_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new', note TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS brend_leads_status ON brend_leads(status, id);
    CREATE TABLE IF NOT EXISTS brend_sessions (
      token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, credential_hash TEXT NOT NULL
    );`);
  const salt = randomBytes(16);
  const expected = await derive(password, salt, 64);
  const credentialHash = hash(login + '\0' + password);
  const limits = new Map();
  function limit(key, max, window = 15 * 60 * 1000) {
    const now = Date.now();
    for (const [k,v] of limits) if (v.until <= now) limits.delete(k);
    let entry = limits.get(key);
    if (!entry) {
      if (limits.size >= 10000) throw fail(429, 'Слишком много запросов. Повторите позже.');
      entry = { count: 0, until: now + window }; limits.set(key, entry);
    }
    if (++entry.count > max) throw fail(429, 'Слишком много попыток. Повторите через 15 минут.');
  }
  function session(req) {
    const token = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('brend_session='))?.slice(14);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) throw fail(401, 'Войдите в кабинет менеджера.');
    const row = db.prepare('SELECT * FROM brend_sessions WHERE token_hash = ?').get(hash(token));
    if (!row || row.expires_at <= Date.now() || row.credential_hash !== credentialHash) throw fail(401, 'Войдите в кабинет менеджера.');
    return hash(token);
  }
  function cookie(token, age) {
    return 'brend_session=' + token + '; HttpOnly; SameSite=Strict; Path=/api/manager; Max-Age=' + age + (production ? '; Secure' : '');
  }
  async function body(req) {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) throw fail(415, 'Ожидается JSON.');
    let size = 0, chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 20000) throw fail(413, 'Слишком большой запрос.');
      chunks.push(chunk);
    }
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error();
      return value;
    } catch { throw fail(400, 'Некорректный запрос.'); }
  }
  const text = (value, max, label) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw fail(400, 'Проверьте поле «' + label + '».');
    return value.trim();
  };
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const send = (code, value) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    try {
      const url = new URL(req.url, origin);
      const path = url.pathname;
      if (path.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store');
        if (!['GET','HEAD'].includes(req.method) && req.headers.origin !== origin) throw fail(403, 'Недопустимый источник запроса.');
        const ip = process.env.TRUST_PROXY === '1' ? String(req.headers['x-real-ip'] || req.socket.remoteAddress) : req.socket.remoteAddress;
        if (path === '/api/health' && req.method === 'GET') {
          db.prepare('SELECT 1').get(); return send(200, { status: 'ok', service: 'brendpack' });
        }
        if (path === '/api/leads' && req.method === 'POST') {
          limit('lead:' + ip, 20);
          const data = await body(req);
          if (data.website) throw fail(400, 'Не удалось отправить заявку.');
          const lead = {
            name: text(data.name, 100, 'Имя'), contact: text(data.contact, 150, 'Телефон или e-mail'),
            format: text(data.format, 30, 'Формат'), city: text(data.city, 40, 'Город'),
            product: text(data.product, 3000, 'Товар и объём')
          };
          const phone = lead.contact.replace(/[\s()+-]/g, '');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.contact) && !/^\d{10,15}$/.test(phone)) throw fail(400, 'Укажите корректный телефон или e-mail.');
          if (!['FBS','FBO','DBS','FBS + FBO','3PL','Ответственное хранение','Кросс-докинг','Копакинг','Нужна консультация'].includes(lead.format) || !['Москва','Краснодар','Другой город'].includes(lead.city)) throw fail(400, 'Проверьте формат работы и город.');
          if (data.consent !== true) throw fail(400, 'Подтвердите согласие на обработку заявки.');
          if (typeof data.requestKey !== 'string' || !/^[a-f0-9-]{36}$/i.test(data.requestKey)) throw fail(400, 'Обновите страницу и повторите отправку.');
          const digest = hash(JSON.stringify(lead));
          const old = db.prepare('SELECT id, payload_hash FROM brend_leads WHERE request_key = ?').get(data.requestKey);
          if (old) {
            if (old.payload_hash !== digest) throw fail(409, 'Данные заявки изменились. Обновите страницу.');
            return send(200, { id: old.id });
          }
          const now = new Date().toISOString();
          const inserted = db.prepare('INSERT INTO brend_leads (request_key,payload_hash,created_at,name,contact,format,city,product,consent_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
            .run(data.requestKey,digest,now,lead.name,lead.contact,lead.format,lead.city,lead.product,now,now);
          return send(201, { id: Number(inserted.lastInsertRowid) });
        }
        if (path === '/api/manager/login' && req.method === 'POST') {
          limit('login:' + ip, 10); limit('login:global', 100);
          const data = await body(req);
          if (typeof data.login !== 'string' || typeof data.password !== 'string' || data.password.length > 256 || data.login.length > 150) throw fail(401, 'Неверный логин или пароль.');
          const actual = await derive(data.password, salt, 64);
          if (!timingSafeEqual(expected, actual) || data.login !== login) throw fail(401, 'Неверный логин или пароль.');
          db.prepare('DELETE FROM brend_sessions WHERE expires_at <= ? OR credential_hash <> ?').run(Date.now(), credentialHash);
          const token = randomBytes(32).toString('hex');
          db.prepare('INSERT INTO brend_sessions VALUES (?,?,?)').run(hash(token), Date.now()+8*3600000, credentialHash);
          res.setHeader('Set-Cookie', cookie(token, 8*3600)); return send(200, { login });
        }
        if (path.startsWith('/api/manager/')) {
          const tokenHash = session(req);
          if (path === '/api/manager/session' && req.method === 'GET') return send(200, { login });
          if (path === '/api/manager/logout' && req.method === 'POST') {
            db.prepare('DELETE FROM brend_sessions WHERE token_hash = ?').run(tokenHash);
            res.setHeader('Set-Cookie', cookie('', 0)); return send(200, { ok: true });
          }
          if (path === '/api/manager/leads' && req.method === 'GET') {
            const status = url.searchParams.get('status') || '';
            if (status && !statuses.includes(status)) throw fail(400, 'Неизвестный статус.');
            const q = (url.searchParams.get('q') || '').slice(0,150);
            const page = Math.max(1, Math.min(100000, parseInt(url.searchParams.get('page'),10) || 1));
            const where = "WHERE (? = '' OR status = ?) AND (name LIKE ? OR contact LIKE ? OR product LIKE ?)";
            const params = [status,status,'%'+q+'%','%'+q+'%','%'+q+'%'];
            const total = db.prepare('SELECT COUNT(*) AS n FROM brend_leads ' + where).get(...params).n;
            const items = db.prepare('SELECT id,created_at,name,contact,format,city,product,status,note,version,updated_at FROM brend_leads ' + where + ' ORDER BY id DESC LIMIT 50 OFFSET ?').all(...params,(page-1)*50);
            return send(200, { items, total, page, pages: Math.max(1,Math.ceil(total/50)) });
          }
          const match = path.match(/^\/api\/manager\/leads\/(\d+)$/);
          if (match && req.method === 'PATCH') {
            const data = await body(req);
            if (!statuses.includes(data.status) || typeof data.note !== 'string' || data.note.length>5000 || !Number.isInteger(data.version) || data.version<0) throw fail(400, 'Проверьте статус и комментарий.');
            const result = db.prepare('UPDATE brend_leads SET status=?, note=?, version=version+1, updated_at=? WHERE id=? AND version=?').run(data.status,data.note,new Date().toISOString(),Number(match[1]),data.version);
            if (!result.changes) throw fail(409, 'Заявка уже изменена. Обновите список перед сохранением.');
            return send(200, { ok: true });
          }
        }
        throw fail(404, 'Не найдено.');
      }
      if (!['GET','HEAD'].includes(req.method)) throw fail(405,'Метод недоступен.');
      let pathname;
      try { pathname = decodeURIComponent(path); } catch { throw fail(400,'Некорректный адрес.'); }
      const publicRoot = resolve(root, 'public');
      const filename = resolve(publicRoot, '.' + (pathname === '/' ? '/index.html' : pathname === '/manager' || pathname === '/manager/' ? '/manager.html' : pathname));
      if (!filename.startsWith(publicRoot + sep) || pathname.includes('\\')) throw fail(404,'Не найдено.');
      const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.ico':'image/x-icon'};
      if (!types[extname(filename)] || !statSync(filename, {throwIfNoEntry:false})?.isFile()) throw fail(404,'Не найдено.');
      res.writeHead(200, {'Content-Type':types[extname(filename)],'Cache-Control':'no-cache'});
      res.end(req.method === 'HEAD' ? undefined : readFileSync(filename));
    } catch (error) {
      if (!error.status) console.error('Ошибка обработки запроса:', error.code || error.name);
      if (!res.headersSent) send(error.status || 500, { error: error.status ? error.message : 'Не удалось выполнить запрос. Повторите позже.' });
      else res.end();
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  server.on('close', () => db.close());
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await createApp();
  server.listen(Number(process.env.PORT || 3101), process.env.HOST || '127.0.0.1', () => console.log('БРЕНДПЭК: сервер запущен.'));
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => server.close());
}
