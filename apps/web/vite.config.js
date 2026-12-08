import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The shared .env lives at the repo root; only VITE_* variables reach the browser.
  envDir: '../..',
  server: { port: 5173, strictPort: true },
});
