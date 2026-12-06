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
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Next.js resolves 'server-only' itself at build time; tests need a no-op stand-in.
      'server-only': path.resolve(__dirname, './tests/stubs/server-only.ts'),
    },
  },
});
