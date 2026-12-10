import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';

// KEY=value lines of an env file (missing file = nothing)
function readEnvFile(file) {
  try {
    return Object.fromEntries(fs.readFileSync(file, 'utf8').split('\n')
      .map((l) => l.replace(/\s+#.*$/, '').match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean).map((m) => [m[1], m[2]]));
  } catch { return {}; }
}

// Passwords of the demo accounts for the login page. They come only from the environment:
// backend/.env (local), the root .env or build args (Docker). Without them the login page
// shows no demo accounts and no password is built into the site.
function demoPasswords(mode) {
  const env = { ...readEnvFile('backend/.env'), ...loadEnv(mode, process.cwd(), 'DEMO_') };
  const out = {};
  for (const role of ['guest', 'staff', 'admin']) {
    const v = env['DEMO_' + role.toUpperCase() + '_PASSWORD'];
    if (v) out[role] = v;
  }
  return out;
}

// /api/* is forwarded to the Django backend, so the browser sees one origin
// (no CORS setup needed, works on any Vite port).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: { __DEMO_PASSWORDS__: JSON.stringify(demoPasswords(mode)) },
  server: {
    proxy: {
      '/api': process.env.API_TARGET || 'http://127.0.0.1:8000',
      // the chat WebSocket (backend/PHOTOS_AND_CHAT_API.md)
      '/ws': { target: process.env.API_TARGET || 'http://127.0.0.1:8000', ws: true }
    }
  }
}));
