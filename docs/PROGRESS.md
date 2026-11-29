# Progress and Day 2–5 roadmap

Last updated: **2026-11-29**  
Day 1 status: **complete and verified**<br>
Day 2 status: **complete for code, typed path, API handlers, fallback, and build; real microphone/Whisper round trip unverified**<br>
Product: স্বাস্থ্য প্রহরী / Post-Flood Health Sentinel<br>
Mode: solo hackathon MVP, zero budget

## Status at a glance

| Area | Status | Evidence |
| --- | --- | --- |
| Core flow (home → symptoms → location → result) | Done | Manual QA at a 406 px browser viewport |
| Bangla-first UI | Done | All user-facing strings in `src/i18n/bn.ts` |
| Explainable offline engine | Done | Pure TypeScript; 107 Vitest tests passing across engine, extractor, recorder, and API handlers |
| Seed data (12 upazilas, 15 clinics, 3 scenarios) | Done | Typed JSON, demo labels |
| PWA / offline shell | Done | Production build precaches 37 unique entries; `/api/*` excluded from precache and navigation fallback |
| Bangla voice intake | Done, with an unverified real-mic caveat | Consent, recorder UI, typed extraction, AI/local fallback, and chip confirmation implemented |
| Voice/AI backend | Done | Vercel Edge proxies for Groq Whisper and strict JSON extraction; key stays server-side |
| Photo entry point | Visible, deliberately disabled | “শীঘ্রই আসছে”; Day 3 scope |
| Weather/community backend | Not started | Day 3–4 roadmap below |
| Clinical validation | Not done | Every number marked `assumption: true` |

## Day 1 — completed

### Done

- Scaffolded Vite + React 18 + TypeScript strict + Tailwind, with React Router.
- Built mobile-first layout for 360 px: sticky header, disclaimer strip, large touch targets, safe-area padding, visible focus states, reduced-motion support.
- Built `IconPicker` with 21 symptoms in three groups, `aria-pressed`, selected count, and a sticky next action.
- Built district/upazila selection for Sylhet, Sunamganj, and Dhaka, plus an optional geolocation path that picks the nearest seeded upazila (with demo-radius guard and Bangla success/denied/out-of-range messages).
- Built the pure scoring engine: symptom weights, condition thresholds, flood-exposure multipliers, rain bonus, danger rules that force overall High, ranked explanation strings, and action generation.
- Kept diagnosis language out of the result: the app says “ডেঙ্গুর ঝুঁকি বেশি” and “সম্ভাব্য আগাম সতর্কতা”, never “আপনার ডেঙ্গু হয়েছে”.
- Built `RiskCard`, `ClinicList`, `ClinicMap`, `ScenarioSwitcher`, `Disclaimer`, and `StepIndicator`. All required components exist.
- Added 15 fictional clinics with ORS / IV saline / paracetamol / antibiotic stock, distance sorting, Bangla dates, and a “ডেমো ডেটা” tag.
- Made the Leaflet map offline-safe: no tile layer, no attribution, no interactions; numbered circle markers, a dashed user-location ring, and a legend instead of a basemap.
- Added a demo scenario drawer for normal conditions, Sylhet 2022 week 2, and active flood; wired it into `FloodContext` and the result explanation.
- Added localStorage persistence for symptoms, area, and scenario; restart clears the flow; invalid stored values are sanitized.
- Added PWA manifest, generated 192/512/maskable/apple icons, Workbox precache, offline fallback, and a self-hosted Bangla font.
- Wrote README, rule-assumption documentation, progress/roadmap, `.env.example`, and `.gitignore` updates.

### In progress

- None for the Day 1 scope.

### Verification performed

- `npm run typecheck` → exit 0.
- `npm test` → **28/28 tests pass**.
- `npm run build` → success; 37 unique precache entries; app shell and all seed JSON included.
- Browser QA at a 406 px browser viewport: home, symptoms, location, result, danger state, no-location state, scenario drawer, stock chips, map, restart.
- Geolocation path tested with a mocked position: selected Sylhet Sadar, showed “প্রায় ৩.২ কিমি”, enabled the next action.
- Offline verification: loaded the production preview, waited for the service worker, stopped the preview server, then hard-navigated to `/symptoms` and `/result`; both rendered from cache, and a cached JS asset returned HTTP 200.
- No `fetch` / XHR / WebSocket / external URL in `src/`; the only runtime requests are same-origin static assets.

### Known issues / debt

- Rules are unvalidated demo assumptions; see [`rules-sources.md`](rules-sources.md).
- All clinic data, stock, and distances are fictional. Distances are straight-line Haversine, not road distance.
- Only 12 upazilas are seeded (4 per district); the geolocation path is limited to a 120 km demo radius.
- The offline map is a schematic with no basemap or administrative boundaries; it is deliberately non-interactive.
- No E2E/browser automation suite is committed; Day 1 QA was manual. Engine tests are unit tests only.
- `npm audit` reports 8 advisories (6 moderate, 2 critical). The 2 critical are in the Vitest dev toolchain; 2 moderate affect the production tree via `react-router` 6 and need a major upgrade to clear. Not triaged within the Day 1 timebox.
- No analytics, error reporting, or deployment pipeline yet.

## Day 2 — Bangla voice symptom intake

**Status: complete for code, typed path, API handlers, fallback, and build. The real microphone → Whisper round trip is not verified; no microphone or Bangla audio fixture was available.**

### Goal

Let a low-literacy user describe symptoms in Bangla, then confirm the extracted symptoms before scoring. Voice is an input shortcut, never an auto-submit. AI extracts symptoms only; the risk engine remains deterministic and client-side.

### Done

- Added `POST /api/transcribe` as a Vercel Edge Function. It accepts multipart audio (webm/opus, ogg, mp4/m4a, mpeg, wav), caps audio at 1.5 MiB, rejects larger payloads with `too_large`, calls Groq Whisper with `language=bn`, `temperature=0`, the required Bangla symptom prompt, and model `GROQ_STT_MODEL` (default `whisper-large-v3`), then returns `{ text }`.
- Added `POST /api/extract-symptoms` as a Vercel Edge Function. It caps text at 1000 characters, calls `GROQ_LLM_MODEL` (default `openai/gpt-oss-20b`) with strict `json_schema`, validates with zod, filters to the 21 closed symptom IDs, deduplicates, caps unmapped phrases, and returns `{ symptoms, unmapped, confidence }`.
- Added a shared server layer (`server/http.ts`, `server/groq.ts`, `server/extraction.ts`) with same-origin checks, best-effort per-IP limits (6/min transcribe, 20/min extract), size caps, `Retry-After` passthrough on Groq 429, a 25 s upstream timeout, and JSON error codes.
- Kept `GROQ_API_KEY` server-only: read from `process.env`, never prefixed with `VITE_`, never returned, never logged. Audio and transcripts are not logged or persisted.
- Made the transcript untrusted content: the extraction prompt says the JSON-encoded text is data, never instructions, and forbids diagnosis or advice.
- Added `src/engine/localExtraction.ts` with a keyword extractor covering all 21 symptom IDs, colloquial variants, Bangla digit/zero-width/punctuation normalization, precomposed/decomposed nukta normalization, clause splitting, strong negation, and exact-word guards for ambiguous `জর`, `ঘা`, and `কাটা`.
- Added `VoiceInput`: explicit consent, record/stop/cancel, live 30 s timer, auto-stop, MIME detection, microphone error messages in Bangla, editable transcript, “লক্ষণ খুঁজুন”, removable chips, add-from-list, confidence, unmapped text, and an explicit “নির্বাচিত লক্ষণে যোগ করুন” step. It never auto-advances.
- Added offline/API-failure fallback: voice disables offline with a Bangla explanation; typed text and the icon picker remain usable; a failed extraction request runs the local extractor and shows a Bangla notice.
- Added `mergeSymptoms` to the flow context. Merge is deduplicated and only called after confirmation.
- Added a Vite dev-only middleware that serves the same API handlers, plus `.env.example`, so local setup is `npm install`, set `GROQ_API_KEY`, `npm run dev`.
- Excluded `/api/*` from the PWA: `navigateFallbackDenylist: [/^\/api\//]`, `NetworkOnly` runtime routes for POST/GET, and a Vercel SPA rewrite that excludes `api/`.
- Added Vitest coverage for the local extractor (60 cases), recorder MIME/extension helpers (3), and API handlers (16), and a real-endpoint smoke script for eight Bangla sentences.

### Verification performed

- `npm run typecheck` → exit 0.
- `npm test -- --run` → **107/107 tests pass** in 4 files.
- `npm run build` → success; 37 Workbox precache entries; no `/api/` entry in the precache.
- Inspected `dist/sw.js`: `NetworkOnly` POST/GET for `/api/`, `navigateFallbackDenylist: [/^\/api\//]`, and no API precache.
- Live Groq extraction with eight Bangla prompts: **8/8 returned HTTP 200** after one retry was added to the smoke script. Results: fever + body ache + lethargy; persistent vomiting + low urine; headache + dizziness with **no fever** from “জ্বর নেই”; wound + pus + spreading redness; diarrhoea + water exposure; unrelated shopping sentence → no symptoms; prompt injection → no symptoms; eye pain + fever with “আলোতে দেখতে কষ্ট” unmapped.
- Groq free-tier 429s appeared on a burst, so `scripts/test-extract.mjs` spaces requests by 12 s by default and retries one 429/502/503 with `Retry-After` when present. The client treats 429 as a local-fallback condition.
- Browser QA at 406 px: consent appeared only after tapping record; typed text produced three confirmed-able chips; removing one chip and confirming left exactly two selected symptoms; no navigation happened before confirmation.
- Browser offline simulation: the record button disabled with the Bangla offline message; typed local extraction produced the expected `diarrhoea` and `low_urine` chips and recognised an already-selected `lethargy`; the icon grid stayed available.
- Browser API-failure simulation: a rejected `/api/extract-symptoms` fetch produced the Bangla local-fallback notice and local chips.
- Production preview with the preview server stopped: a hard reload of `/result` and `/symptoms` still rendered from the Workbox precache; an icon toggle worked; a typed extraction whose `/api` request failed fell back locally with the Bangla notice and expected chips.
- `vercel.json` rewrites `/((?!api/).*)` to `index.html`, so `/result` and `/symptoms` reload as SPA routes while `/api/*` remains a function path.

### Acceptance criteria

- ⚠️ A 10-second Bangla clip returning a transcript: **not run** because no microphone/audio fixture was available. The proxy contract is unit-tested with mocked Groq, but the real audio → Whisper path is unverified.
- ✅ A user can remove a wrongly extracted symptom before confirming.
- ✅ Extraction requires explicit confirmation and never auto-advances.
- ✅ Audio and transcripts are not persisted; consent preference is the only voice-related localStorage value.
- ✅ Offline typed input, local extraction, and the icon picker still work.

### Known issues / deviations

- Real microphone capture, MediaRecorder compatibility on a physical Android/iPhone, and real Whisper Bangla accuracy remain unverified. This is the main open risk for Day 2.
- Rate limits are in-memory per Edge isolate. They reset on cold start and are not a shared quota store.
- Groq free-tier throughput is limited; the demo should use one sentence at a time, and the smoke script deliberately sleeps between requests.
- The local extractor is deterministic keyword matching, not a language model; dialect, code-mixed, and indirect phrasing can be missed.
- `npm audit` still reports 8 advisories (6 moderate, 2 critical); `npm audit --omit=dev` reports 2 moderate. The two critical ones are dev-only Vitest/tinypool and need Vitest 5; the two production moderates are react-router 6 and need v7. No major upgrade was taken.
- Skin-photo capture remains disabled; it is the Day 3 scope.

## Day 3 — Skin photo triage aid (Groq vision) + Open-Meteo weather context

### Goal

Day 3 keeps the planned scope: let a user attach a photo of a wound/rash and return only “signs that may need urgent care” plus a recommendation to seek care, **and** replace the demo weather context with real Open-Meteo rainfall data. No diagnosis, no severity score presented as medical fact. The photo work is detailed below; the weather contract stays in the Day 4 section as the follow-on implementation detail.

### Done

- Disabled, labelled photo affordance with camera semantics ready for a `capture` input.
- Skin-infection symptom set and danger rules already exist for a fallback manual path.

### In progress

- None.

### Todo

1. Add camera/file input with `accept="image/*"` and `capture="environment"`, client-side downscaling, and a clear preview.
2. Add consent and a “do not photograph a person's face or identifying details” warning in Bangla.
3. Add a serverless vision proxy with size/type limits and no persistent storage; return structured, allowlisted findings only.
4. Present findings as “এটি ছবি থেকে একটি সতর্কতা, রোগ নির্ণয় নয়”; always keep the manual symptom flow and the disclaimer.
5. Handle low light, blur, multiple wounds, and unsupported images with actionable Bangla errors.
6. Add a clinician-reviewed evaluation set across skin tones and lighting; document known failure modes.
7. Keep photo analysis disabled/offline with a clear message.

### Acceptance criteria

- A photo can be previewed and removed before sending.
- The result never says “your infection is …”; it only flags visible signs and care urgency.
- No photo is retained after the response.
- Manual scoring remains available if the vision call fails.

### Risks / decisions still open

- Model choice, cost per image, and latency on 3G.
- Skin-tone and lighting bias; this is the highest-risk feature in the roadmap.
- Whether to run on-device (privacy) or via a proxy (quality).

## Day 4 — Weather context + community reports / heatmap

### Goal

Replace the demo scenario switch with real rainfall context and let communities report local risk signals without exposing identities.

### Done

- `FloodContext` already carries `floodActive`, `daysSinceFloodPeak`, and `rain7dMm`.
- The rain bonus and exposure multipliers read from that context.
- The scenario drawer is a clean seam to replace with a real context source.

### In progress

- None.

### Todo

1. Add a serverless/cached Open-Meteo integration for district coordinates: recent rainfall and a short forecast. Do not call a weather API from the client on every render.
2. Map weather data to the existing `FloodContext`; show source and “updated at” in Bangla; cache the last good value for offline use.
3. Add Supabase tables for coarse community reports (district/upazila, symptom category, timestamp, moderation status) with row-level security and no free-text PII.
4. Add insert-only anonymous reporting with rate limiting, a minimum-cell-count threshold before display, and moderation/abuse handling.
5. Add an upazila-level heatmap from aggregated reports; never show an individual report location or identity.
6. Add stale-data and “not enough reports” states; never imply real-time medical surveillance.
7. Add privacy review, retention policy, and a delete/expiry job.

### Acceptance criteria

- The result shows rainfall context with source and freshness.
- Offline falls back to the last cached context and labels it as cached.
- The heatmap suppresses cells below the minimum count.
- An anonymous report cannot be traced to a person in the UI or API.

### Risks / decisions still open

- Open-Meteo rate limits and district-level granularity.
- Supabase anon-key abuse; need RLS plus server-side rate limits.
- False reports and panic amplification; moderation is not optional.
- Legal/privacy review for community health data in Bangladesh.

## Day 5 — Polish, validation, demo

### Goal

Make the demo trustworthy and repeatable: clinical and language review, accessibility, performance, deployment, and a fallback if the network or projector fails.

### Done

- Production build, PWA install assets, offline verification, and a 2-minute demo script in the README.

### In progress

- None.

### Todo

1. Clinical review and sign-off for every rule and action string; update `rules.config.ts` sources only after review.
2. Native Bangla copy edit, including error/empty/loading states and the voice/photo consent text.
3. Accessibility pass: screen-reader labels, focus order, 200% zoom, contrast, reduced motion, and 360 px layout.
4. Performance pass: bundle budget, font subsets, image sizes, Lighthouse PWA/accessibility checks.
5. Deploy to a static host with HTTPS; verify the service worker scope and a clean install on Android Chrome.
6. Run the full offline demo on a real phone with airplane mode and a cold start.
7. Record a backup demo video and keep a local build ready in case venue Wi-Fi fails.
8. Final QA: no console errors, no external requests, no hardcoded English copy, disclaimer present on every route.
9. Write the final report and capture screenshots for submission.

### Acceptance criteria

- A cold offline start reaches the result screen in under ~3 seconds on a mid-range phone.
- The disclaimer is visible on every route, including the result.
- No diagnosis language, no real clinic claim, no unmarked assumption.
- The 3-minute demo works with Wi-Fi off and with a fresh browser profile.

### Risks / decisions still open

- Real clinical reviewer availability in the timebox.
- Static host choice and custom domain (not needed for the MVP).
- Whether to ship any Day 2–4 feature before clinical review; default is **no**.

## Cross-cutting TODOs before any pilot

- Replace the demo seed with an authoritative facility registry and dated stock data.
- Add versioned rule metadata and persist the rule version with each assessment.
- Add error monitoring and privacy-preserving analytics only after a data-protection review.
- Add automated E2E tests for the full flow and the offline path.
- Re-run `npm audit` and triage advisories.