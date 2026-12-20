// Gateway gộp 2 game vào 1 port, mỗi game một sub route:
//   /spy/       -> who-is-spy   (SPY_PORT, mặc định 3012)
//   /monopoly/  -> monopoly-deal (MONOPOLY_PORT, mặc định 3011)
// Bỏ prefix trước khi chuyển tiếp, hỗ trợ cả WebSocket (socket.io). Không cần dependency.
const http = require('http');
const net = require('net');

const PORT = Number(process.env.GATEWAY_PORT || 8555);
const ROUTES = [
  { prefix: '/spy', port: Number(process.env.SPY_PORT || 3012), name: 'Ai là gián điệp?' },
  { prefix: '/monopoly', port: Number(process.env.MONOPOLY_PORT || 3011), name: 'Monopoly Deal' }
];

function matchRoute(url) {
  const path = url.split('?')[0];
  for (const r of ROUTES) {
    if (path === r.prefix) return { route: r, redirect: true };
    if (path.startsWith(r.prefix + '/')) return { route: r, target: url.slice(r.prefix.length) || '/' };
  }
  return null;
}

function forwardedHeaders(req, route) {
  const headers = { ...req.headers };
  const prior = req.headers['x-forwarded-for'];
  const ip = req.socket.remoteAddress || '';
  headers['x-forwarded-for'] = prior ? `${prior}, ${ip}` : ip;
  headers['x-forwarded-prefix'] = route.prefix;
  return headers;
}

function landingPage() {
  const links = ROUTES.map(r => `<a href=".${r.prefix}/">${r.name}</a>`).join('');
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Boardgame Hub</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#182238;color:#eef1f6;font:16px/1.5 system-ui,sans-serif}
main{display:flex;flex-direction:column;gap:12px;width:min(360px,90vw)}h1{margin:0 0 8px;font-size:26px;color:#e8dcc0}
a{display:block;padding:16px 18px;border-radius:12px;background:#202c46;border:1px solid rgba(232,220,192,.2);color:#eef1f6;text-decoration:none;font-weight:700}
a:hover{border-color:#e8dcc0}</style></head><body><main><h1>Boardgame Hub</h1>${links}</main></body></html>`;
}

const server = http.createServer((req, res) => {
  const m = matchRoute(req.url);
  if (!m) {
    const path = req.url.split('?')[0];
    if (path === '/' || path === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(landingPage());
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Không tìm thấy. Thử /spy/ hoặc /monopoly/');
  }
  if (m.redirect) {
    // Thêm "/" cuối để đường dẫn tương đối (assets, socket.io) đúng sub route
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    res.writeHead(301, { location: `.${m.route.prefix}/${q}`.replace(/^\.\//, './') });
    return res.end();
  }
  const upstream = http.request({
    host: '127.0.0.1',
    port: m.route.port,
    method: req.method,
    path: m.target,
    headers: forwardedHeaders(req, m.route)
  }, (up) => {
    res.writeHead(up.statusCode || 502, up.headers);
    up.pipe(res);
  });
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`Server ${m.route.name} (port ${m.route.port}) chưa chạy.`);
  });
  req.pipe(upstream);
});

// WebSocket upgrade cho socket.io
server.on('upgrade', (req, socket, head) => {
  const m = matchRoute(req.url);
  if (!m || m.redirect) return socket.destroy();
  const up = net.connect(m.route.port, '127.0.0.1', () => {
    const headers = forwardedHeaders(req, m.route);
    let raw = `${req.method} ${m.target} HTTP/${req.httpVersion}\r\n`;
    for (const [k, v] of Object.entries(headers)) {
      for (const val of Array.isArray(v) ? v : [v]) raw += `${k}: ${val}\r\n`;
    }
    up.write(raw + '\r\n');
    if (head && head.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

server.listen(PORT, () => {
  console.log(`Boardgame gateway on http://0.0.0.0:${PORT}`);
  for (const r of ROUTES) console.log(`  ${r.prefix}/ -> 127.0.0.1:${r.port}`);
});
