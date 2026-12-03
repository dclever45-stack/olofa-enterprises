const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'submissions.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function ensureSubmissionsFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SUBMISSIONS_FILE)) {
    fs.writeFileSync(
      SUBMISSIONS_FILE,
      JSON.stringify({ orders: [], inquiries: [], newsletters: [] }, null, 2)
    );
  }
}

function readSubmissions() {
  ensureSubmissionsFile();
  try {
    return JSON.parse(fs.readFileSync(SUBMISSIONS_FILE, 'utf8'));
  } catch {
    return { orders: [], inquiries: [], newsletters: [] };
  }
}

function writeSubmissions(data) {
  ensureSubmissionsFile();
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(data, null, 2));
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      const indexFallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(indexFallback, (fallbackErr, content) => {
        if (fallbackErr) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
      });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheHeader = ext === '.html' ? 'no-cache' : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheHeader
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  // Healthcheck
  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { status: 'ok', brand: 'Olofa Enterprises' });
  }

  // Catalog
  if (req.method === 'GET' && pathname === '/api/products') {
    try {
      const products = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
      return sendJson(res, 200, { products });
    } catch (err) {
      return sendJson(res, 500, { error: 'Unable to load catalog' });
    }
  }

  // Place Order / Reservation
  if (req.method === 'POST' && pathname === '/api/orders') {
    try {
      const body = await parseBody(req);
      const { customerName, email, phone, deliveryCity, items, currency } = body;

      if (!customerName || !email || !Array.isArray(items) || items.length === 0) {
        return sendJson(res, 400, {
          error: 'Please provide your full name, email address, and at least one jewelry piece.'
        });
      }

      const reference = `OLFA-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
      const db = readSubmissions();
      const record = {
        reference,
        customerName: String(customerName).trim(),
        email: String(email).trim(),
        phone: String(phone || '').trim(),
        deliveryCity: String(deliveryCity || '').trim(),
        currency: currency === 'NGN' ? 'NGN' : 'USD',
        items,
        createdAt: new Date().toISOString()
      };
      db.orders.push(record);
      writeSubmissions(db);

      return sendJson(res, 201, {
        message: 'Your acquisition reservation has been registered with Olofa Enterprises.',
        reference,
        order: record
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid order request' });
    }
  }

  // Bespoke Commissions & Private Viewing Appointments
  if (req.method === 'POST' && pathname === '/api/inquiries') {
    try {
      const body = await parseBody(req);
      const { type, name, email, phone } = body;
      if (!name || !email) {
        return sendJson(res, 400, { error: 'Name and email are required.' });
      }
      const ticket = `INQ-${Math.floor(10000 + Math.random() * 90000)}`;
      const db = readSubmissions();
      const entry = {
        ticket,
        type: type || 'bespoke',
        ...body,
        name: String(name).trim(),
        email: String(email).trim(),
        phone: String(phone || '').trim(),
        createdAt: new Date().toISOString()
      };
      db.inquiries.push(entry);
      writeSubmissions(db);

      return sendJson(res, 201, {
        message: 'Thank you. A senior concierge at Olofa Enterprises will contact you within 24 hours.',
        ticket
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Invalid inquiry request' });
    }
  }

  // Newsletter
  if (req.method === 'POST' && pathname === '/api/newsletter') {
    try {
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      }
      const db = readSubmissions();
      if (!db.newsletters.some((n) => n.email === email)) {
        db.newsletters.push({ email, subscribedAt: new Date().toISOString() });
        writeSubmissions(db);
      }
      return sendJson(res, 201, {
        message: 'Welcome to the Olofa Enterprises Private Circle.'
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Unable to subscribe' });
    }
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStatic(req, res, pathname);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain' });
  res.end('Method Not Allowed');
});

ensureSubmissionsFile();

server.listen(PORT, HOST, () => {
  console.log(`Olofa Enterprises website listening at http://${HOST}:${PORT}`);
});
