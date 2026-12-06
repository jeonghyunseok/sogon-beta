import { defineConfig } from 'vite';

// npm run dev → http://localhost:5173
// 같은 터미널에서 `npm run api`(Flask, 8765)를 켜 두면 /api 요청이 프록시됩니다.
export default defineConfig({
  root: '.',
  server: {
    port: 5173,
    open: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8765',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist-vite',
    emptyOutDir: true,
  },
});
