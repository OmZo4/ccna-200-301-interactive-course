import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:single` (vite build --mode single) produces one self-contained dist-single/index.html
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    plugins: single ? [react(), viteSingleFile()] : [react()],
    base: './',
    build: { outDir: single ? 'dist-single' : 'dist', chunkSizeWarningLimit: 4000 },
  };
});
