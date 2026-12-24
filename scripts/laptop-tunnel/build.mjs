// Run from the Authentik checkout. Only these public settings enter the builds.
import { build, loadConfigFromFile } from 'vite';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, rename, symlink, copyFile } from 'node:fs/promises';

const project = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(project);
const base = process.argv[2] || join(homedir(), 'Library/Application Support/Authentik/LaptopTunnel');
await mkdir(base, { recursive: true, mode: 0o700 });
const version = await mkdtemp(join(base, 'release-'));
const api = 'https://apiz.tabrik.app';
const dashboard = 'https://devz.tabrik.app';
for (const name of ['forms', 'dashboard']) {
  const { config } = await loadConfigFromFile({command: 'build', mode: 'production'}, join(project, 'vite.config.ts'));
  // Build the anonymous form reader separately. Never serve the full Vite dev server.
  if (name === 'forms') {
    config.publicDir = false;
    config.build.rollupOptions.input = { embed: join(project, 'client/form-embed.html') };
  }
  await build({
    ...config, configFile: false, envDir: false, logLevel: 'warn',
    define: {
      'import.meta.env.VITE_BETTER_AUTH_URL': JSON.stringify(dashboard),
      'import.meta.env.VITE_FORMS_URL': JSON.stringify(api),
      'import.meta.env.VITE_FORM_EMBED_ORIGIN': JSON.stringify(api),
    },
    build: { ...config.build, outDir: join(version, name) },
  });
}
await copyFile(join(project, 'scripts/laptop-tunnel/gateway.mjs'), join(base, 'gateway.mjs'));
const next = version + '.link';
await symlink(version, next);
await rename(next, join(base, 'current'));
console.log('Published the dashboard and isolated forms build in', version);
