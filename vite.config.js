import { defineConfig } from 'vite';

export default defineConfig({
  base: '/mundo-python/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    passWithNoTests: true
  }
});
