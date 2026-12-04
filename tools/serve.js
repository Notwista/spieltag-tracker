import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  lan: { type: 'boolean' },
  port: { type: 'string', default: '4173' },
} });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Ungültiger Port.');

const root = fileURLToPath(new URL('../web', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const pathname = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = resolve(root, `.${pathname}`);
    const type = types[extname(file)];
    if (!file.startsWith(`${root}${sep}`) || !type) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, values.lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Lokal: http://127.0.0.1:${port}/`);
  if (values.lan) {
    for (const [name, addresses] of Object.entries(networkInterfaces())) {
      for (const address of addresses.filter(({ family, internal }) => family === 'IPv4' && !internal)) {
        console.log(`${name}: http://${address.address}:${port}/`);
      }
    }
  }
});
