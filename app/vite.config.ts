import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Build stamp for the Studio backup and the Growth OS record: the short git
// commit (Vercel sets VERCEL_GIT_COMMIT_SHA while building) and the package
// version. Both are empty strings when unknown, e.g. in local dev. Read
// through globalThis so this file needs no Node type package.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __STUDIO_COMMIT__: JSON.stringify((env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7)),
    __STUDIO_VERSION__: JSON.stringify(env.npm_package_version || ''),
  },
  server: {
    fs: {
      // Allow importing the engine HTML from the repo root (one level up from /app)
      allow: ['..'],
    },
  },
});
