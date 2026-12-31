import { defineConfig, loadEnv as viteEnv } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-ignore PostCSS plugin shared with CSS fixture tests
import {scalableType} from './scripts/scalable-type.mjs';
import { cpSync } from 'node:fs';
// @ts-ignore build script in plain Node
import { stagePublicFiles } from './scripts/site-media.mjs';
// @ts-ignore deployment-only media list
import { writePracticeMedia } from './scripts/practice-media.mjs';
// @ts-ignore deployment-only media list
import { writeBookMedia } from './scripts/book-media.mjs';
import openHost from './content/open-host.json';
import voiceHost from './content/voice-host.json';
import { printDesign } from './src/libraryPrint';
import editions from './content/editions.json';
// @ts-ignore plain JS server module
import { apiMiddleware, loadEnv } from './server/api.mjs';

/** The only places the built app may load from or talk to. Dev builds skip it so Vite's own live reload keeps working. */
function contentSecurityPolicy(mode: string) {
  const env = viteEnv(mode, process.cwd(), '');
  const origin = (u?: string) => { try { return u ? new URL(u.includes('://') ? u : `https://${u}`).origin : ''; } catch { return ''; } };
  const notion = origin(env.VITE_NOTION_PROXY), auth = origin(env.VITE_FIREBASE_AUTH_DOMAIN);
  const voices=env.VITE_SHARED_VOICES==='1'?voiceHost.origin:'';
  const video = 'https://voa-video-ns.akamaized.net https://voa-video.voanews.eu';
  const publishers = [...new Set(editions.map(b => new URL(b.pdf.url).origin))].join(' ');
  return [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://s.ytimg.com https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://i.ytimg.com https://*.googleusercontent.com https://www.gstatic.com",
    "font-src 'self' data:",
    `media-src 'self' blob: data: ${voices} ${notion} ${video}`.trim(),
    `connect-src 'self' ${openHost.origin} ${voices} https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://firebaseinstallations.googleapis.com https://content-firebaseappcheck.googleapis.com https://www.google.com ${notion} ${publishers} ${video}`.trim(),
    `frame-src https://www.youtube-nocookie.com https://www.youtube.com https://accounts.google.com https://www.google.com https://www.recaptcha.net ${auth}`.trim(),
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
  ].join('; ');
}

export default defineConfig(({ mode }) => ({
  css:{postcss:{plugins:[scalableType]}},
  plugins: [
    react(),
    {
      name: 'site-media-and-pdf-decoder',
      apply: 'build',
      async writeBundle({ dir }, bundle) {
        if (!dir) throw Error('A directory is required to stage the lesson media');
        await stagePublicFiles(dir);
        writePracticeMedia(dir,bundle);
        // Local assets are fetched on demand by the PDF worker. No CDNs.
        for (const item of ['standard_fonts', 'wasm', 'LICENSE']) {
          cpSync(`node_modules/pdfjs-dist/${item}`, `${dir}/pdfjs/${item}`, { recursive: true });
        }
        writeBookMedia(dir,bundle);
      },
    },
    // Keep the planner and games independent of the full course payload.
    // Both views are derived from the same JSON as the lessons on every build.
    {
      name: 'lesson-outlines',
      enforce: 'pre',
      transform(source, id) {
        if (id.endsWith('.json?spines')) {
          const titles = JSON.parse(source) as import('./src/reading').Book[];
          return JSON.stringify(titles.map(b => [
            b.id, b.title, b.level, b.category, b.pages,
            b.original ? 'story' : !b.pdf ? 'picture' : b.cover ? 'cover' : 'type',
            b.alternateOf || '', b.pdf?.prefersRelay ? 1 : 0,
            ...(b.pdf && (!b.cover || b.jacket) ? [printDesign(b)] : []),
          ]));
        }
        if (id.endsWith('/clips.json?summaries')) {
          const clips = JSON.parse(source) as Record<string,unknown>[];
          return JSON.stringify(clips.map(({id,title_th,kind,channel,level,minutes})=>({id,title_th,kind,channel,level,minutes})));
        }
        if (id.endsWith('.json?terms')) {
          const {code,units} = JSON.parse(source) as import('./src/courses').CourseFile;
          return JSON.stringify({code,units:units.map(({id,vocab})=>({id,vocab}))});
        }
        if (id.endsWith('.json?headings')) {
          const {code,units} = JSON.parse(source) as import('./src/courses').CourseFile;
          return JSON.stringify({code,units:units.map(({id,title_th,title_en,minutes})=>({id,title_th,title_en,minutes}))});
        }
        if (id.endsWith('.json?roles')) {
          // Make each phrase searchable while the full script, quiz and definitions stay in the lesson chunk.
          const lesson = JSON.parse(source);
          type Cast = { head:string; cast:{name:string}[]; turns:unknown[] };
          const scenes = lesson.scenes.filter((s:{k:string})=>s.k==='dialogue');
          const items = (lesson.rehearsals ?? []).map((r:Cast & {topic:string;goal:string;lines?:string[];listenFor:{focus:string}},i:number)=>{
            const scene:Cast = r.lines ? r : scenes[i];
            return {head:scene.head,topic:r.topic,goal:r.goal,focus:r.listenFor.focus,names:scene.cast.map(c=>c.name),count:r.lines?.length ?? scene.turns.length};
          });
          return JSON.stringify({id:lesson.id,items});
        }
        if (!id.endsWith('.json?outline') && !id.endsWith('.json?examples')) return;
        const data = JSON.parse(source);
        if (id.endsWith('?examples')) {
          const scenes = data.scenes.filter((s: { k: string }) => s.k === 'examples')
            .map(({ items, v }: { items: string[][]; v?: string }) => ({ items, v }));
          return JSON.stringify({ id: data.id, week: data.week, scenes });
        }
        const { scenes, notes, quiz, sections, rehearsals, ...outline } = data;
        return JSON.stringify(quiz ? { ...outline, questionCount: quiz.length } : outline);
      },
    },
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
  build: {
    copyPublicDir: false,
    rollupOptions: { output: {
      // Unit pages load one class. Quick Run may still ask for the full review pool.
      manualChunks(id) {
        const course=/\/content\/courses\/([A-Z0-9]+)\.json$/.exec(id);
        if (course) return 'bu-'+course[1];
      },
    } },
  },
  base: './',
  server: { port: 5190 },
}));
