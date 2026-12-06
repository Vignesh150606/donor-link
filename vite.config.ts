/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { brand, cssVarName } from './src/config/brand.ts';
import { manifest, offlineHtml } from './src/config/pwa.ts';

/** Turns src/config/brand.ts into CSS variables and fills the HTML meta tags, so brand lives in one file. */
function brandPlugin(): Plugin {
  return {
    name: 'donorlink-brand',
    // The manifest and the offline page are built from brand.ts too: served in dev, written to dist on build.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/manifest.webmanifest') { res.setHeader('Content-Type', 'application/manifest+json'); res.end(JSON.stringify(manifest())); }
        else if (req.url === '/offline/') { res.setHeader('Content-Type', 'text/html'); res.end(offlineHtml()); }
        else next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest()) });
      this.emitFile({ type: 'asset', fileName: 'offline/index.html', source: offlineHtml() });
    },
    transformIndexHtml(html) {
      const vars = Object.entries(brand.colors)
        .map(([k, v]) => `${cssVarName(k)}:${v}`)
        .join(';');
      return html
        .replaceAll('%BRAND_NAME%', brand.name)
        .replaceAll('%BRAND_TAGLINE%', brand.tagline)
        .replaceAll('%BRAND_DESCRIPTION%', brand.description)
        .replaceAll('%BRAND_THEME%', brand.themeColor)
        .replace('</head>', `<style>:root{${vars}}</style></head>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), brandPlugin()],
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
