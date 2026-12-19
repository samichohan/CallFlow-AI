import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    fileParallelism: false,
    include: ['src/test/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', '.next', 'out', 'build', 'dist'],
    environmentOptions: {
      jsdom: {
        url: 'http://localhost:3000',
      },
    },
    setupFiles: ['./src/test/setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
      '@/lib': path.resolve(__dirname, './lib'),
      '@/lib/prisma': path.resolve(__dirname, './lib/prisma.ts'),
    },
  },
});