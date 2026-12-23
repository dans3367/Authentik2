import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Resolve shared form components' runtimes from this app's dependencies.
    dedupe: ['react', 'react-dom', 'lottie-web'],
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@/components': path.resolve(__dirname, './src/components'),
      '@/lib': path.resolve(__dirname, './src/lib'),
      '@/hooks': path.resolve(__dirname, './src/hooks')
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // Each form shows one theme, so its artwork stays out of the shared stylesheet.
    assetsInlineLimit: file => file.includes('/form-themes/') ? false : undefined,
    sourcemap: false
  },
  server: {
    port: 3003,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: {
      port: 3003,
      host: '0.0.0.0'
    }
  }
});