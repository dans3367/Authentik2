import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Vendor chunk name -> npm packages, used by build.rollupOptions.output.manualChunks.
const VENDOR_CHUNK_GROUPS: Record<string, string[]> = {
  // Core React libraries — long-lived, cacheable across deploys.
  // (scheduler is react-dom's runtime; Rollup's object form pulled it in implicitly.)
  'react-vendor': ['react', 'react-dom', 'scheduler'],

  // State management — touched by nearly every page; small enough
  // that bundling together avoids per-route duplication.
  'state-vendor': ['@reduxjs/toolkit', 'react-redux', 'redux-persist'],

  // Data fetching — same rationale as state-vendor.
  'query-vendor': ['@tanstack/react-query', '@tanstack/react-table'],

  // Form handling — used on most input-heavy pages; co-locating
  // keeps zod in one place instead of inlined per page.
  'form-vendor': ['react-hook-form', '@hookform/resolvers', 'zod'],

  // Date and utility libraries — cheap and shared widely.
  'utils-vendor': ['date-fns', 'nanoid'],
};
const VENDOR_CHUNKS: Record<string, string> = Object.fromEntries(
  Object.entries(VENDOR_CHUNK_GROUPS).flatMap(([chunk, pkgs]) => pkgs.map((p) => [p, chunk])),
);

export default defineConfig({
  // The server also loads VITE_OPEN_ROUTER from .env. Only expose public
  // client configuration, even when Vite is running inside Express.
  envPrefix: ['VITE_API_PORT', 'VITE_BETTER_AUTH_URL', 'VITE_LOYALTY_CARD_ORIGIN', 'VITE_CONVEX_URL', 'VITE_FORMS_URL'],
  plugins: [
    react(),
  ],
  optimizeDeps: {
    exclude: ['stripe']
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client", "src"),
      "@shared": path.resolve(__dirname, "shared"),
      "@assets": path.resolve(__dirname, "attached_assets"),
    },
  },
  root: path.resolve(__dirname, "client"),
  build: {
    outDir: path.resolve(__dirname, "dist/public"),
    emptyOutDir: true,
    // Each form shows one theme, so its artwork stays out of the shared stylesheet.
    assetsInlineLimit: file => file.includes('/form-themes/') ? false : undefined,
    rollupOptions: {
      input: {
        app: path.resolve(__dirname, 'client/index.html'),
        embed: path.resolve(__dirname, 'client/form-embed.html'),
      },
      output: {
        // Vite 8 bundles with Rolldown, which only accepts manualChunks
        // as a function. Each module is assigned by the npm package it
        // lives in (the segment after its last `node_modules/`).
        manualChunks(id) {
          const marker = 'node_modules/';
          const idx = id.lastIndexOf(marker);
          if (idx === -1) return;
          const rest = id.slice(idx + marker.length).split('/');
          const pkg = rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0];
          return VENDOR_CHUNKS[pkg];
        },

        // Groupings live in VENDOR_CHUNK_GROUPS at the top of this file.
        //
        // NOTE: deliberately removed from manualChunks (Vite will
        // split them per-route via its import graph):
        //   * @radix-ui/* — 12 primitives bundled all-or-nothing as
        //     `radix-vendor` (~276 KB) loaded modulepreloaded on every
        //     route, even pages using 3-4 primitives.
        //   * lucide-react / class-variance-authority / clsx /
        //     tailwind-merge — were `ui-vendor` (~115 KB); lucide
        //     tree-shakes very well per icon set used per page.
        //   * @aws-sdk/* — server-only deps. Used by R2/S3 (avatars,
        //     newsletter images, card images). Grouping them caused
        //     Vite to preload an `aws-vendor` chunk on every cold load
        //     even though no client code imports them.
        // recharts stays out so it ships only with /email-analytics
        // and /analytics (already lazy-loaded routes).
      }
    },
    // Most route chunks are well below 500 KB; large editor / chart
    // chunks (newsletter editors, AreaChart) are knowingly lazy-loaded
    // and don't affect cold start.
    chunkSizeWarningLimit: 1000
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    cors: true,
    hmr: {
      host: '0.0.0.0',
      // Let Vite automatically determine the client port
      // This works better with proxies and tunnels
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5002',
        changeOrigin: true,
        secure: false,
      }
    },
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
