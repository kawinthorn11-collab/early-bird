import { defineConfig, loadEnv as viteEnv } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore plain JS server module
import { apiMiddleware, loadEnv } from './server/api.mjs';

/** The only places the built app may load from or talk to. Dev builds skip it so Vite's own live reload keeps working. */
function contentSecurityPolicy(mode: string) {
  const env = viteEnv(mode, process.cwd(), '');
  const origin = (u?: string) => { try { return u ? new URL(u.includes('://') ? u : `https://${u}`).origin : ''; } catch { return ''; } };
  const notion = origin(env.VITE_NOTION_PROXY), auth = origin(env.VITE_FIREBASE_AUTH_DOMAIN);
  return [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://s.ytimg.com https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://i.ytimg.com https://*.googleusercontent.com https://www.gstatic.com",
    "font-src 'self' data:",
    "media-src 'self' blob: data:",
    `connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://firebaseinstallations.googleapis.com https://content-firebaseappcheck.googleapis.com https://www.google.com ${notion}`.trim(),
    `frame-src https://www.youtube-nocookie.com https://www.youtube.com https://accounts.google.com https://www.google.com https://www.recaptcha.net ${auth}`.trim(),
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
  ].join('; ');
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: 'content-security-policy',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy(mode) }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head-prepend' },
      ],
    },
    {
      name: 'dev-api',
      async configureServer(server) { await loadEnv(); server.middlewares.use(apiMiddleware()); },
      async configurePreviewServer(server) { await loadEnv(); server.middlewares.use(apiMiddleware()); },
    },
  ],
  base: './',
  server: { port: 5190 },
}));
