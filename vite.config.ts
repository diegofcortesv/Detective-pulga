import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Las hojas originales del paquete de terceros solo sirven para generar los recortes en assets/gen/. No se
 * publican tal cual: la licencia gratuita no permite redistribuir el paquete.
 */
const dropThirdParty = (): Plugin => ({
  name: 'drop-third-party',
  apply: 'build',
  closeBundle() {
    rmSync(resolve(__dirname, 'dist/assets/third_party'), { recursive: true, force: true });
  },
});

export default defineConfig({
  // base relativa: el build funciona en cualquier subcarpeta (p. ej. public_html/pulguita/)
  base: './',
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  plugins: [dropThirdParty()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
