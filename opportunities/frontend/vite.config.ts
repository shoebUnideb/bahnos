import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    host: true,
    allowedHosts: true,
    proxy: {
      // More-specific prefix first — auth endpoints go to auth-service
      '/api/auth': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
      // Opportunities platform API
      '/api': {
        target: 'http://127.0.0.1:8004',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8004',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8004',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
