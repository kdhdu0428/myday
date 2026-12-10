import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const workerOrigin = process.env.MY_DAY_WORKER_ORIGIN || 'http://127.0.0.1:8787'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api/holidays': { target: workerOrigin, changeOrigin: true } },
  },
})
