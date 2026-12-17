import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      // En desarrollo, envía las consultas del chat al puente local de Ollama.
      '/ollama': {
        target: 'http://127.0.0.1:11435',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/ollama/, ''),
      },
    },
  },
})
