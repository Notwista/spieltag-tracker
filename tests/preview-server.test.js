import assert from 'node:assert/strict';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { createPreviewServer } from '../tools/serve.js';

test('Die localhost-Vorschau liefert nur die App und sperrt vorhandene Testdateien', async (t) => {
  const parent = resolve(tmpdir());
  const directory = await mkdtemp(join(parent, 'spieltag-vorschau-'));
  assert.equal(dirname(directory), parent);
  const web = join(directory, 'web');
  await mkdir(join(web, 'js'), { recursive: true });
  const assets = ['index.html', 'styles.css', 'js/app.js', 'js/completed-match.js', 'js/elements.js',
    'js/match.js', 'js/match-editor.js', 'js/storage.js'];
  for (const asset of assets) await copyFile(new URL(`../web/${asset}`, import.meta.url), join(web, asset));
  await writeFile(join(web, 'local-roster.js'), 'export default ["Spieler Muster"];\n');
  await writeFile(join(web, 'andere-datei.js'), 'export default "synthetisch";\n');
  await writeFile(join(directory, 'repo-notiz.md'), 'Synthetische Repo-Notiz\n');
  const server = await createPreviewServer(web);
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  assert.equal(server.address().address, '127.0.0.1');
  const url = `http://127.0.0.1:${server.address().port}`;

  for (const path of ['/', ...assets.map((asset) => `/${asset}`), '/styles.css?test=1']) {
    const response = await fetch(url + path);
    assert.equal(response.status, 200, path);
    assert.ok((await response.text()).length > 0, path);
  }
  for (const path of ['/local-roster.js', '/LOCAL-ROSTER.JS', '/local-roster.js?test=1', '/andere-datei.js',
    '/js/%2e%2e/local-roster.js', '/%6cocal-roster.js', '/repo-notiz.md', '/package.json', '/tools/serve.js']) {
    const response = await fetch(url + path);
    assert.equal(response.status, 404, path);
    assert.equal(await response.text(), '', path);
  }
});
