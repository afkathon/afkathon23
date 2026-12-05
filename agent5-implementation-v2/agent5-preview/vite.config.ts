import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';
export default defineConfig({
  resolve: { alias: {
    react: fileURLToPath(new URL('./node_modules/react', import.meta.url)),
    'react-dom': fileURLToPath(new URL('./node_modules/react-dom', import.meta.url)),
  } },
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  esbuild: { jsx: 'automatic' },
});
