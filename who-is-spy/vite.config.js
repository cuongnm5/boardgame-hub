import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tài nguyên tương đối để chạy được cả ở domain gốc lẫn subpath (vd: /spy/)
  base: './',
  server: {
    host: true,
    port: 5173,
    open: false,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3002',
        ws: true
      }
    }
  }
});
