import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    allowedHosts: [
      "jazzily-unsoothable-griffin.ngrok-free.dev" // 🔥 your ngrok URL
    ]
  }
})