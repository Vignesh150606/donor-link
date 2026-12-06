/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { brand, cssVarName } from './src/config/brand.ts';

/** Turns src/config/brand.ts into CSS variables and fills the HTML meta tags, so brand lives in one file. */
function brandPlugin(): Plugin {
  return {
    name: 'donorlink-brand',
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
