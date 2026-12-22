import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/Sequence/',
  server: {
    proxy: {
      '/seq-ws': {
        target: 'ws://127.0.0.1:3002',
        ws: true,
      },
      '/seq-api': {
        target: 'http://127.0.0.1:3002',
        changeOrigin: true,
      },
    },
  },
});
