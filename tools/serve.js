import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ...['app', 'completed-match', 'elements', 'match', 'match-editor', 'storage'].map((name) =>
    [`/js/${name}.js`, [`js/${name}.js`, 'text/javascript']]),
]);

export async function createPreviewServer(root = fileURLToPath(new URL('../web', import.meta.url))) {
  const directory = await realpath(root);
  return createServer(async (request, response) => {
    const asset = assets.get(request.url.split('?', 1)[0]);
    if (!asset) {
      response.writeHead(404).end();
      return;
    }
    try {
      const [path, type] = asset;
      const file = resolve(directory, path);
      if (await realpath(file) !== file) {
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { lan: { type: 'boolean' }, port: { type: 'string', default: '4173' } } });
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Ungültiger Port.');
  const server = await createPreviewServer();
  server.listen(port, values.lan ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Lokal: http://127.0.0.1:${port}/`);
    if (values.lan) {
      for (const [name, addresses] of Object.entries(networkInterfaces())) {
        for (const address of addresses.filter(({ family, internal }) => family === 'IPv4' && !internal)) {
          console.log(`${name}: http://${address.address}:${port}/`);
        }
      }
    }
  });
}
