// Only loaded by the laptop gateway when development is explicitly enabled.
// Keep Vite private. Serve a complete, in-memory bundle after each successful edit.
import { createHash } from 'node:crypto';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'vite';
import { cardWorker, project, tunnelConfig } from './config.mjs';

const workerPath = join(project, 'scripts/laptop-tunnel/card-worker.js');

function preview(name) {
  const cards = name === 'cards';
  const page = cards ? '/loyalty-card.html' : '/form-embed.html';
  const prefix = cards ? '/card-assets/' : '/assets/';
  const listeners = new Set();
  let version, files, previous, timer, building = false, queued = false;

  async function rebuild() {
    if (building) { queued = true; return; }
    building = true;
    try {
      const config = await tunnelConfig(name, 'development');
      const result = await build({
        ...config,
        // React's JSX debug locations include absolute paths on the Mac.
        oxc: { jsx: { development: false } },
        build: { ...config.build, write: false, minify: false, sourcemap: false },
      });
      const next = new Map(result.output.map(item => [
        '/' + item.fileName, item.type === 'chunk' ? item.code : item.source,
      ]));
      // The HTML references content-hashed JS and CSS. Skip unrelated edits.
      if (!next.has(page)) throw new Error('Missing preview page ' + page);
      const html = String(next.get(page));
      const worker = cards ? await readFile(workerPath, 'utf8') : '';
      const id = createHash('sha256').update(html).update(worker).digest('hex').slice(0, 16);
      if (version === id) return;
      const script = prefix + 'reload-' + id + '.js';
      next.set(script, `const events = new EventSource('/__live/${name}');
events.onmessage = event => {
  if (event.data !== '${id}') { events.close(); location.reload(); }
};`);
      next.set(page, html.replace('</head>', `<script type="module" src="${script}"></script></head>`));
      if (cards) {
        const assets = [...next.keys()].filter(path => path.startsWith(prefix));
        next.set('/card-worker.js', cardWorker('release-dev-' + id, assets, worker));
      }
      previous = files;
      files = next;
      version = id;
      console.error('Updated public development preview:', name, version);
      for (const res of listeners) res.write('data: ' + version + '\n\n');
    } catch (error) {
      console.error('Could not rebuild ' + name + '. Keeping the last successful preview.', error.message);
    } finally {
      building = false;
      if (queued) { queued = false; schedule(); }
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 150);
  }
  void rebuild();
  return {
    schedule,
    get ready() { return !!files; },
    get(path) { return files?.get(path) ?? previous?.get(path); },
    subscribe(res) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform' });
      if (version) res.write('data: ' + version + '\n\n');
      listeners.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      res.on('close', () => { clearInterval(ping); listeners.delete(res); });
    },
  };
}

export function start() {
  process.chdir(project);
  process.env.NODE_ENV = 'development';
  const cards = preview('cards');
  const forms = preview('forms');
  const watchError = error => console.error('Development watch failed:', error.message);
  for (const folder of ['client', 'shared']) {
    watch(join(project, folder), { recursive: true }, (_, file) => {
      if (!file || /(^|\/)(node_modules|\.git|dist)\//.test(file) || !/\.(tsx?|jsx?|css|json|html|svg|png|webp|ttf|woff2?)$/.test(file)) return;
      cards.schedule();
      forms.schedule();
    }).on('error', watchError);
  }
  watch(join(project, 'scripts/laptop-tunnel'), (_, file) => {
    if (file === 'card-worker.js') cards.schedule();
  }).on('error', watchError);
  return { cards, forms };
}
