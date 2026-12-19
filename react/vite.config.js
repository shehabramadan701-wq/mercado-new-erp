import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' عشان ملفات البناء تشتغل من أي فولدر (IIS أو Laravel public)
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, host: true },
})
