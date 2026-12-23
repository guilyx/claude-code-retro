import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Same policy as vercel.json: the page may only talk to itself, plus the Anthropic API
// for the optional roast. Keeps "nothing leaves your browser" enforced, not just promised.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https://api.anthropic.com; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";

export default defineConfig({
  plugins: [react()],
  preview: { headers: { 'Content-Security-Policy': CSP } },
  base: './',
  build: {
    outDir: 'dist/web',
    emptyOutDir: true,
    target: 'es2022',
  },
  worker: { format: 'es' },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
