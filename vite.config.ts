import { defineConfig } from 'vite';

// base relativa: la build funziona anche servita da una sottocartella (es. la pagina di prova pubblicata).
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1000,
    // Duello, picchiaduro originale e scacchiera esplorabile
    rollupOptions: { input: { main: 'index.html', realtime: 'realtime.html', classic: 'classic.html', arena: 'arena.html' } },
  },
});
