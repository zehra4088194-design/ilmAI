import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // Nested repo copies (`ilm-seo-fix/`, `.claude/worktrees/`) hold duplicate test files that
    // import through this checkout's node_modules and hang the forks pool on startup.
    exclude: [
      '**/node_modules/**',
      '**/.next/**',
      '**/services/**',
      '**/.claude/**',
      'ilm-seo-fix/**',
      'projects/**',
    ],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
