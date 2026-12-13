import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const hasCustomGlb = fs.existsSync(path.resolve(__dirname, 'public/models/tp-v1.glb'));

export default defineConfig({
  plugins: [react()],
  define: {
    __HAS_CUSTOM_GLB__: JSON.stringify(hasCustomGlb),
  },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/') ||
            id.includes('node_modules/zustand/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('node_modules/framer-motion') ||
            id.includes('node_modules/lenis')
          ) {
            return 'vendor-motion';
          }
          if (
            id.includes('node_modules/@react-three/postprocessing') ||
            id.includes('node_modules/postprocessing') ||
            id.includes('node_modules/n8ao')
          ) {
            return 'vendor-postprocessing';
          }
          if (
            id.includes('node_modules/@react-three/') ||
            id.includes('node_modules/three-stdlib') ||
            id.includes('node_modules/maath') ||
            id.includes('node_modules/troika-')
          ) {
            return 'vendor-r3f';
          }
          if (id.includes('node_modules/three/')) {
            return 'vendor-three';
          }
          return undefined;
        },
      },
    },
  },
});
