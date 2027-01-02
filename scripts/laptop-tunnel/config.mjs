import { loadConfigFromFile } from 'vite';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const project = fileURLToPath(new URL('../../', import.meta.url));
const api = 'https://apiz.tabrik.app';
const dashboard = 'https://devz.tabrik.app';

export async function tunnelConfig(name, mode) {
  const { config } = await loadConfigFromFile({command: 'build', mode}, join(project, 'vite.config.ts'));
  // The public listeners only serve these purpose-built clients, never the dashboard or Vite.
  if (name !== 'dashboard') {
    config.publicDir = false;
    config.build.rollupOptions.input = name === 'forms'
      ? { embed: join(project, 'client/form-embed.html') }
      : { card: join(project, 'client/loyalty-card.html') };
    if (name === 'cards') config.build.assetsDir = 'card-assets';
  }
  return {
    mode,
    ...config, configFile: false, envDir: false, logLevel: 'warn',
    define: {
      'import.meta.env.VITE_BETTER_AUTH_URL': JSON.stringify(name === 'cards' ? api : dashboard),
      'import.meta.env.VITE_LOYALTY_CARD_ORIGIN': JSON.stringify(api),
      'import.meta.env.VITE_FORMS_URL': JSON.stringify(api),
      'import.meta.env.VITE_FORM_EMBED_ORIGIN': JSON.stringify(api),
    },
  };
}

export function cardWorker(version, assets, worker) {
  return `const cacheName = 'loyalty-${version}', assets = ${JSON.stringify(assets)};\n` + worker;
}
