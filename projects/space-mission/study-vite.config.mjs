import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const space = dirname(fileURLToPath(import.meta.url));
const repository = resolve(space, '../..');
const slug = process.env.ILMAI_BUILD_PROJECT;
if (!['space-exploration', 'plants'].includes(slug)) throw new Error('Invalid ILMAI_BUILD_PROJECT');
const project = slug === 'plants' ? resolve(space, '../plants-project') : space;

export default defineConfig({
  root: resolve(project, 'study-entry'),
  base: '/project-experiences/' + slug + '/',
  plugins: [tailwindcss(), react()],
  resolve: { alias: { '@': resolve(project, 'src') }, dedupe: ['react', 'react-dom'] },
  css: { postcss: { plugins: [] } },
  publicDir: false,
  appType: 'mpa',
  envDir: false,
  envPrefix: 'ILMAI_EXPERIENCE_PUBLIC_',
  build: { outDir: resolve(repository, 'public/project-experiences', slug), emptyOutDir: true, sourcemap: false },
});
