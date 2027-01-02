// Switch only the two public clients. Leave the dashboard and release symlink alone.
import { execFileSync } from 'node:child_process';
import { copyFile, rename, symlink, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2];
if (!['development', 'static'].includes(mode)) throw Error('Choose development or static');
const base = join(homedir(), 'Library/Application Support/Authentik/LaptopTunnel');
const link = join(base, 'development.mjs');
await copyFile(new URL('./gateway.mjs', import.meta.url), join(base, 'gateway.mjs'));
if (mode === 'development') {
  const next = link + '.' + process.pid;
  await symlink(new URL('./development.mjs', import.meta.url), next);
  await rename(next, link);
} else {
  await unlink(link).catch(error => { if (error.code !== 'ENOENT') throw error; });
}
execFileSync('/bin/launchctl', ['kickstart', '-k', 'gui/' + process.getuid() + '/app.tabrik.authentik.gateway']);
console.log('Selected', mode, 'for apiz.tabrik.app');
