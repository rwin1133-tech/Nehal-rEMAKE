import { defineConfig } from 'vite';
// Relative base so the build works under any GitHub Pages sub-path (username.github.io/repo/).
export default defineConfig({ base: './', build: { target: 'es2020', chunkSizeWarningLimit: 900 } });
