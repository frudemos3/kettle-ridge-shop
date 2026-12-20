// Kettle Ridge, order online. A demo store: no database, no payment, no outside calls.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 4173;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const LOG = path.join(ROOT, 'data', 'orders.log');
const PRODUCTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8'));
const PROMOS = { WINTER10: 10 };
const FIRST_ORDER = 50215;
const MAX_QTY = 10;

const orders = [];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; if (raw.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve(null); }
    });
  });
}

function checkOrder(body) {
  if (!body || typeof body !== 'object') return 'Bad request.';
  const c = body.customer || {};
  for (const field of ['name', 'email', 'street']) {
    if (!String(c[field] || '').trim()) return 'Please fill in your name, email and street.';
  }
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return 'Your cart is empty.';
  for (const item of items) {
    if (!PRODUCTS.find((p) => p.sku === item.sku)) return 'Unknown product.';
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_QTY) return 'Quantity must be 1 to 10 per item.';
  }
  return null;
}

function serveFile(req, res) {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/api/products' && req.method === 'GET') return send(res, 200, PRODUCTS);

  if (req.url === '/api/promo' && req.method === 'POST') {
    const body = await readBody(req);
    const code = String((body && body.code) || '').trim().toUpperCase();
    if (!PROMOS[code]) return send(res, 404, { error: 'That code does not work.' });
    return send(res, 200, { percent: PROMOS[code] });
  }

  if (req.url === '/api/orders' && req.method === 'GET') return send(res, 200, orders);

  if (req.url === '/api/orders' && req.method === 'POST') {
    const body = await readBody(req);
    const problem = checkOrder(body);
    if (problem) return send(res, 400, { error: problem });
    // A real shop talks to a payment service here. This pause stands in for it.
    await new Promise((r) => setTimeout(r, 800));
    const order = {
      orderId: 'W-' + (FIRST_ORDER + orders.length),
      at: new Date().toISOString(),
      items: body.items.map((i) => ({ sku: i.sku, qty: i.qty })),
      promo: body.promo || null,
      totals: body.totals || null,
      customer: body.customer,
    };
    orders.push(order);
    fs.appendFileSync(LOG, JSON.stringify(order) + '\n');
    return send(res, 200, { orderId: order.orderId });
  }

  if (req.url.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
  serveFile(req, res);
});

fs.mkdirSync(path.dirname(LOG), { recursive: true });
server.listen(PORT, () => console.log('Kettle Ridge shop on http://localhost:' + PORT));
