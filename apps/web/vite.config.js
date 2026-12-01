// eslint-disable-next-line import/no-extraneous-dependencies
import { defineConfig } from 'vite';
// eslint-disable-next-line import/no-extraneous-dependencies
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// https://vitejs.dev/constants/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 2001,
    strictPort: true,
  },
  preview: {
    port: 2001,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@core': path.resolve(__dirname, '../../packages/core'),
      '@shared': path.resolve(__dirname, '../../packages/shared'),
    },
  },
  define: {
    'process.env': {},
  },
  optimizeDeps: {
    include: ['zod', '@anatine/zod-nestjs', '@anatine/zod-openapi'],
  },
  build: {
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
});
