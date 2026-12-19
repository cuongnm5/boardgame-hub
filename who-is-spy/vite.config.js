import { defineConfig } from 'vite';

export default defineConfig({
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
