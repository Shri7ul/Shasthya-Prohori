import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { handleExtract } from './server/extract';
import { handleTranscribe } from './server/transcribe';
import { handleVoiceIntake } from './server/voiceIntake';

const SEED_FILES = ['upazilas', 'clinics', 'scenarios'] as const;

/** Emit readable copies of the seed JSON so Workbox explicitly precaches them. */
function emitSeedJson(): Plugin {
  return {
    name: 'emit-seed-json',
    apply: 'build',
    generateBundle() {
      for (const name of SEED_FILES) {
        const source = readFileSync(resolve(process.cwd(), 'src', 'data', name + '.json'), 'utf-8');
        this.emitFile({ type: 'asset', fileName: 'seed/' + name + '.json', source });
      }
    },
  };
}

async function readRequestBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

/** Run the same serverless handlers under Vite dev so no second process is needed. */
function localApi(): Plugin {
  return {
    name: 'local-ai-api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use((request, response, next) => {
        const pathname = request.url?.split('?')[0] ?? '';
        const handler =
          pathname === '/api/transcribe'
            ? handleTranscribe
            : pathname === '/api/extract-symptoms'
              ? handleExtract
              : pathname === '/api/voice-intake'
                ? handleVoiceIntake
                : null;
        if (!handler) {
          next();
          return;
        }

        void (async () => {
          try {
            const method = request.method ?? 'GET';
            const body = method === 'GET' || method === 'HEAD' ? undefined : await readRequestBody(request);
            const host = request.headers.host ?? 'localhost:5173';
            const headers = new Headers();
            for (const [name, value] of Object.entries(request.headers)) {
              if (Array.isArray(value)) headers.set(name, value.join(', '));
              else if (typeof value === 'string') headers.set(name, value);
            }
            const apiRequest = new Request(new URL(request.url ?? '/', 'http://' + host), {
              method,
              headers,
              body: body && body.length > 0 ? body : undefined,
            });
            const apiResponse = await handler(apiRequest);
            response.statusCode = apiResponse.status;
            apiResponse.headers.forEach((value, name) => response.setHeader(name, value));
            response.end(Buffer.from(await apiResponse.arrayBuffer()));
          } catch {
            if (!response.headersSent) {
              response.statusCode = 500;
              response.setHeader('content-type', 'application/json; charset=utf-8');
              response.setHeader('cache-control', 'no-store');
            }
            response.end(JSON.stringify({
              ok: false,
              error: { code: 'internal_error', message: 'Local API failed.' },
            }));
          }
        })();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.GROQ_API_KEY) process.env.GROQ_API_KEY ??= env.GROQ_API_KEY;
  if (env.GROQ_STT_MODEL) process.env.GROQ_STT_MODEL ??= env.GROQ_STT_MODEL;
  if (env.GROQ_LLM_MODEL) process.env.GROQ_LLM_MODEL ??= env.GROQ_LLM_MODEL;
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY ??= env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL ??= env.GEMINI_MODEL;
  if (env.GEMINI_MODEL_FALLBACK) process.env.GEMINI_MODEL_FALLBACK ??= env.GEMINI_MODEL_FALLBACK;
  if (env.STT_PROVIDER_ORDER) process.env.STT_PROVIDER_ORDER ??= env.STT_PROVIDER_ORDER;

  return {
    server: {
      watch: {
        // Windows editors can briefly lock temp files; do not let that kill dev.
        ignored: ['**/.*.tmpdir/**', '**/*.tmpdir/**', '**/*.tmp'],
      },
    },
    plugins: [
      react(),
      localApi(),
      emitSeedJson(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'স্বাস্থ্য প্রহরী — বন্যার পরে স্বাস্থ্যঝুঁকি',
          short_name: 'স্বাস্থ্য প্রহরী',
          description: 'বন্যা-পরবর্তী ডেঙ্গু, পানিশূন্যতা ও ত্বকের সংক্রমণের ঝুঁকি বোঝার অফলাইন সহায়ক।',
          lang: 'bn',
          dir: 'ltr',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#f4fbf8',
          theme_color: '#0f766e',
          categories: ['health', 'medical'],
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,json,woff,woff2}'],
          navigateFallback: 'index.html',
          // API routes must always reach the serverless functions, never the SPA shell.
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /\/api\//,
              handler: 'NetworkOnly',
              method: 'POST',
            },
            {
              urlPattern: /\/api\//,
              handler: 'NetworkOnly',
              method: 'GET',
            },
          ],
        },
      }),
    ],
  };
});
