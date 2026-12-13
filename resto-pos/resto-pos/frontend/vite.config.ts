import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 🚀 NEW: This exposes Vite to your local Wi-Fi network!
  server: {
    host: '0.0.0.0',
    port: 5173
  },
  build: {
    rollupOptions: {
      input: {
        menu: './menu.html',
        kitchen: './kitchen.html',
        staff: './staff-dashboard.html',
        admin: './admin.html',
        platform: './platform.html',
      },
    },
  },
});