import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const mounts = [
  ['/app-a/', resolve(root, 'app-a-host/dist/host/browser')],
  ['/app-b/', resolve(root, 'app-b-provider/dist/site/browser')],
];
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const port = Number(process.env.PORT ?? 8080);
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  const text = 'text/plain; charset=utf-8';
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return reply(405, text, 'Metodo non supportato');
  }
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.includes('\\') || path.includes('\0')) throw new Error('Percorso non valido');
  } catch {
    return reply(400, text, 'Percorso non valido');
  }
  if (path === '/' || path === '/app-a' || path === '/app-b') {
    res.writeHead(302, { Location: path === '/' ? '/app-a/' : `${path}/` }).end();
    return;
  }

  const mount = mounts.find(([prefix]) => path.startsWith(prefix));
  if (!mount) return reply(404, text, 'File non trovato');
  const [prefix, directory] = mount;
  const relative = path.slice(prefix.length) || 'index.html';
  const file = resolve(directory, relative);
  if (!file.startsWith(`${directory}${sep}`)) return reply(404, text, 'File non trovato');
  try {
    const body = await readFile(file);
    return reply(200, types[extname(file)] ?? 'application/octet-stream', body);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return reply(404, text, 'File non trovato');
    console.error(error);
    return reply(500, text, 'Errore nella lettura del file');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`App A: http://127.0.0.1:${port}/app-a/`);
  console.log(`App B: http://127.0.0.1:${port}/app-b/`);
});
