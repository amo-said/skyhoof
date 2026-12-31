import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Older TV web engines (Fire OS 6 on the first Fire TV Stick 4K) need older JavaScript syntax
    target: ['es2020', 'chrome80'],
    chunkSizeWarningLimit: 1500,
  },
});
