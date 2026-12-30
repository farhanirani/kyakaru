const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3457;
const ROOT = path.join(__dirname, 'public'); // only this folder is served (and publishable)
const DATA = path.join(__dirname, 'data.txt');
const EMPTY = '{"ideas":[],"currentId":null}';

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.txt': 'text/plain',
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (url === '/data.txt') {
    if (req.method === 'GET') {
      const body = fs.existsSync(DATA) ? fs.readFileSync(DATA, 'utf8') : EMPTY;
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end(body);
    }
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          JSON.parse(body);
          fs.writeFileSync(DATA, body, 'utf8');
          res.writeHead(200, { 'Content-Type': 'text/plain' });
          res.end('ok');
        } catch {
          res.writeHead(400);
          res.end('bad json');
        }
      });
      return;
    }
  }

  const file = path.join(ROOT, url === '/' ? 'index.html' : url.slice(1));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end('not found');
  }
  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

server.listen(PORT, () => console.log(`http://localhost:${PORT}`));
