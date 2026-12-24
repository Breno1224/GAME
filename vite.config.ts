import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` gera a versão para hospedar em dist/; `npm run build:single` gera um único HTML em dist-single/.
export default defineConfig(({ mode }) => ({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, ...(mode === 'single' ? { outDir: 'dist-single' } : { assetsInlineLimit: 0 }) },
  server: { host: '127.0.0.1', port: 5173 },
}));
