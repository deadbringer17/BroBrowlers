import { defineConfig } from 'vite';

// base relativa: la build funziona anche servita da una sottocartella (es. la pagina di prova pubblicata).
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1000 },
});
