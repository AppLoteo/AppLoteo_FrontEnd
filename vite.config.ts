import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Destino del backend NestJS (puede sobrescribirse con VITE_BACKEND_URL)
const BACKEND = process.env.VITE_BACKEND_URL || 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // permite abrir desde localhost y 127.0.0.1 en cualquier navegador
    port: 5173,
    // Puente interno: el front pide a /api/... (mismo origen) y Vite lo
    // reenvía al backend. Esto evita por completo los problemas de CORS
    // entre el navegador (Chrome / Edge) y el backend en el puerto 3000.
    proxy: {
      '/api': {
        target: BACKEND,
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
