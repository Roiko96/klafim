// שרת סטטי קטן לבדיקות מקומיות. מגיש את public עם אותן כותרות ש-nginx מגיש בשרת האמיתי.
// שימוש: node tools/serve.js [port]
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8', '.xml': 'text/xml; charset=utf-8' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Cache-Control': 'no-cache',
};
function start(port) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(ROOT, p);
      const send = (code, f) => fs.readFile(f, (err, buf) => {
        if (err) { res.writeHead(404, HEADERS); return res.end('404'); }
        res.writeHead(code, Object.assign({ 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }, HEADERS));
        res.end(buf);
      });
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(404, path.join(ROOT, '404.html'));
      send(200, file);
    });
    srv.listen(port || 0, '127.0.0.1', () => resolve(srv));
  });
}
module.exports = { start, HEADERS };
if (require.main === module) start(Number(process.argv[2]) || 8790).then((s) => console.log('http://127.0.0.1:' + s.address().port));
