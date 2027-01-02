// Run from the Authentik checkout. Only these public settings enter the builds.
import { build } from 'vite';
import { cardWorker, project, tunnelConfig } from './config.mjs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { mkdir, mkdtemp, rename, symlink, copyFile, readFile, readdir, writeFile } from 'node:fs/promises';

process.chdir(project);
const base = process.argv[2] || join(homedir(), 'Library/Application Support/Authentik/LaptopTunnel');
await mkdir(base, { recursive: true, mode: 0o700 });
const version = await mkdtemp(join(base, 'release-'));
for (const name of ['forms', 'cards', 'dashboard']) {
  const config = await tunnelConfig(name, 'production');
  await build({ ...config, build: { ...config.build, outDir: join(version, name) } });
}
const cards = join(version, 'cards');
const assets = (await readdir(join(cards, 'card-assets'))).map(name => '/card-assets/' + name);
const worker = await readFile(join(project, 'scripts/laptop-tunnel/card-worker.js'), 'utf8');
await writeFile(join(cards, 'card-worker.js'),
  cardWorker(basename(version), assets, worker));
await copyFile(join(project, 'scripts/laptop-tunnel/gateway.mjs'), join(base, 'gateway.mjs'));
const next = version + '.link';
await symlink(version, next);
await rename(next, join(base, 'current'));
console.log('Published the dashboard and isolated forms and cards builds in', version);
