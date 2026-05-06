import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Pre-bundle heavy TF.js packages so Vite doesn't time-out scanning them.
    include: [
      '@tensorflow/tfjs',
      'upscaler',
      '@upscalerjs/esrgan-slim/2x',
      '@upscalerjs/esrgan-slim/3x',
      '@upscalerjs/esrgan-slim/4x',
    ],
  },
  build: {
    // TF.js uses SharedArrayBuffer, which requires specific COOP/COEP headers
    // in production. For this demo we just ensure the chunks aren't too huge.
    chunkSizeWarningLimit: 3000,
  },
});
