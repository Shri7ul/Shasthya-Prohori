# স্বাস্থ্য প্রহরী · Post-Flood Health Sentinel

A Bangla-first, offline-capable PWA that helps flood-affected communities in Bangladesh understand post-flood health risk and find nearby clinic stock. **Day 3 adds real Open-Meteo river and rainfall context**, while the risk engine stays fully client-side, deterministic, and offline.

> **এটি রোগ নির্ণয় নয়, আগাম সতর্কতা মাত্র। জরুরি হলে এখনই হাসপাতালে যান।**  
> This is not a diagnosis, only an early warning. In an emergency, go to a hospital now.

## Why this exists

After floods, dengue, dehydration from diarrhoea, and skin infections rise at the same time that roads, power, and connectivity are unreliable. The app is designed for a 360 px Android phone, in Bangla, with large touch targets and no dependency on a network for the core flow.

## What works today

- Home → symptom picker → district/upazila → explainable risk result.
- 21 symptoms across dengue, dehydration, and skin infection.
- Transparent client-side scoring with per-condition reasons and medical-safe Bangla wording.
- Overall Low / Medium / High result; danger signs elevate the overall result to High.
- Bangla voice intake: record, live timer, auto-stop at 30 s, transcript plus symptom chips from one `/api/voice-intake` request. The transcript stays editable.
- Gemini `gemini-3.8-flash` is the primary model; `gemini-3.5-flash-lite` is the fallback. If Gemini fails, is rate-limited, times out, or returns an empty/invalid result, the server tries Flash-Lite, then Groq Whisper.
- Gemini now uses the stable **`POST /v1beta/models/{model}:generateContent`** API with inline audio, `systemInstruction`, and a JSON `responseSchema`. The old Interactions API beta path, `Api-Revision`, Gemini `store`/body `model`, and Gemini `temperature` were removed.
- Gemini 3 thinking is set to the **minimum supported level**: `LOW` for `gemini-3.8-flash` (it does not support `MINIMAL`) and `MINIMAL` for `gemini-3.5-flash-lite`.
- Provider timeouts: Gemini primary **15 s**, Gemini fallback **10 s**, Groq text **12 s**, server total **35 s**. No provider starts after the budget is gone. The client aborts at **40 s** and offers a cancel button.
- Typed extraction also gets the 40 s client timeout, a **“লক্ষণ খুঁজছি…”** progress state, and a cancel button.
- Extracted symptoms appear as removable chips. **Nothing is merged until the user taps “নির্বাচিত লক্ষণে যোগ করুন”**; the app never auto-advances.
- Offline and API-failure fallback: a deterministic Bangla keyword extractor runs on the phone. Typed text and the normal icon picker keep working without a network.
- Explicit Bangla consent names Google Gemini **and** Groq, says we do not store audio/transcripts, and warns that free-tier services may use inputs to improve their products, so personal details should not be spoken.
- **Live weather and flood context** for the selected upazila from Open-Meteo, fetched in the browser.
- **Historical mode**: pick a date or use a June 2022 Sylhet/Sunamganj preset; the same card uses archive rainfall and historical GloFAS discharge.
- **Demo mode** remains an explicit override. The scenario switcher no longer pretends to be live data.
- What-to-do-now list and the nearest 3 demo clinics with ORS / IV saline / paracetamol / antibiotic stock.
- Offline map made from Leaflet circle markers only: **no online tile requests**, so it still works without a connection.
- Installable PWA with Workbox precache. API routes are excluded from precache and from the SPA navigation fallback.
- Skin-photo capture is deliberately visible but disabled with **“শীঘ্রই আসছে”** (coming soon).

## Weather / flood context (Day 3)

The `FloodContext` consumed by the engine is still exactly:

```ts
{ floodActive: boolean; daysSinceFloodPeak: number | null; rain7dMm: number }
```

The engine, weights, thresholds, exposure multipliers, rain bonus, and danger rules in `src/engine` were **not modified**.

### Live source

1. Forecast API: daily `precipitation_sum`, `past_days=14`, `forecast_days=1`, `timezone=Asia/Dhaka`, for the selected upazila's coordinates.
2. Flood API: daily `river_discharge` (GloFAS), `past_days=30`, same point and timezone.
3. `deriveFloodContext(series)` is pure and unit-tested:
   - baseline = median of the 30-day discharge window before the latest reading;
   - a peak qualifies when `max >= 2 × baseline`;
   - `daysSinceFloodPeak` = calendar days from that peak to the latest reading;
   - `floodActive` = today is at least `0.8 × peak` **and** a qualifying peak exists;
   - `rain7dMm` = sum of the last 7 calendar days of rain, rounded to 0.1;
   - basis is `river+rain`, `rain-only`, or `unavailable`.
4. Every threshold is marked `assumption: true` in `src/lib/weatherRules.ts` and documented as **TODO validate**.
5. No UI throw: each request has an 8 s `AbortController` timeout, shape validation, and NaN-safe parsing.
6. Successful snapshots are cached per upazila/date in localStorage with `fetchedAt`. Stale/offline data is labelled with its age in Bangla. If there is no cache, the UI falls back to the selected demo scenario and says so.
7. Requests run once when the upazila or date changes, not on every render. Loading never blocks the result screen.

### River status wording

The card translates the derived numbers into plain Bangla:

- **স্বাভাবিক** — no qualified flood peak and no rising signal.
- **বাড়ছে** — current discharge is above `1.2 × baseline` and at the observed high.
- **বন্যা চলছে** — `floodActive` is true.
- **বন্যা কমেছে — X দিন আগে** — a qualified peak exists and today is below `0.8 × peak`.

If the 2× heuristic finds no qualified peak, the card says so with the real median, observed maximum, and date, and suggests nearby upazilas or dates. It does **not** invent a receding-flood claim.

### Real verification performed this session

Live Open-Meteo calls were made from the implementation (not mocked):

| Point | Date | 7-day rain | Current | 30-day median | Observed max | Result |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Sylhet Sadar | 2022-06-30 | 149.9 mm | 19.46 | 18.72 | 24.94 (2022-06-20) | 1.33× median; no qualified 2× peak |
| Sunamganj Sadar | 2022-06-29 | 156.3 mm | 1,314.22 | 904.73 | 1,736.8 (2022-06-19) | 1.92× median; no qualified 2× peak |
| Sylhet Sadar | live, 2026-11-30 | 2.1 mm | 5.82 | 6.65 | 7.99 (2026-11-01) | normal |
| Sunamganj Sadar | live, 2026-11-30 | 0.2 mm | 298.23 | 355.05 | 429.53 (2026-11-01) | normal |

The June 2022 presets are real archive queries, but the explicit 2× rule is stricter than the observed GloFAS ratios. This is disclosed in the card rather than “fixed” by changing the threshold.

## Architecture

```text
microphone → POST /api/voice-intake
             ├─ Gemini 3.8 Flash (audio + JSON schema, 15 s)
             ├─ Gemini 3.5 Flash-Lite (audio + JSON schema, 10 s)
             └─ Groq Whisper → Gemini/Groq text extraction (12 s)
                                      ↓
                 transcript + removable symptom chips
                                      ↓
                         user confirms explicitly
                                      ↓
                  existing pure client-side risk engine

Open-Meteo forecast + flood APIs (browser)
             ↓
   deriveFloodContext() (pure, tested)
             ↓
   FloodContext → same risk engine
```

`POST /api/transcribe` is kept as a Groq-only legacy endpoint for backcompat. The current UI does not call it. Typed text uses `/api/extract-symptoms`.

The AI layer only proposes symptom IDs. It never computes a score, risk level, diagnosis, or treatment advice. The risk engine in `src/engine` has no network dependency.

## Stack

- Vite 6 + React 18 + TypeScript (strict)
- Tailwind CSS 3
- React Router 6
- `vite-plugin-pwa` / Workbox
- React Leaflet + Leaflet (no tile layer)
- Vitest
- zod for server response validation
- Vercel Functions: Node.js runtime for `/api/voice-intake` and `/api/extract-symptoms`; Edge for the legacy `/api/transcribe`
- Google Gemini `generateContent`: `gemini-3.8-flash` primary, `gemini-3.5-flash-lite` fallback
- Groq: `whisper-large-v3` for Bangla speech fallback; `openai/gpt-oss-20b` for strict JSON text fallback
- Open-Meteo forecast, historical archive, and GloFAS flood APIs
- Self-hosted Noto Sans Bengali via `@fontsource/noto-sans-bengali`

## Run locally

Tested with Node `v24.18.0` and npm `11.16.0`; Node 20+ should work.

```bash
npm install
cp .env.example .env.local       # macOS/Linux; on PowerShell: Copy-Item .env.example .env.local
# edit .env.local: set GEMINI_API_KEY (primary) and GROQ_API_KEY (fallback)
npm run dev                      # http://localhost:5173
```

At least one provider key is required. Set both keys to exercise the intended Gemini → Gemini Flash-Lite → Groq order. Weather works without any key.

`npm run dev` serves both the Vite app and the API. A development-only Vite middleware converts Node requests to Web `Request` objects and calls the same handlers used by the deployed Functions.

**Runtime choice:** `/api/voice-intake` is Node.js with `maxDuration: 60`; the provider loop is capped at **35 s** in code. `/api/extract-symptoms` is also Node with `maxDuration: 60`. Vercel's current Hobby duration limit is 300 s with Fluid Compute; 60 s is valid and is what this project uses. The legacy `/api/transcribe` stays on Edge.

Optional alternative: `npx vercel dev` serves the `api/` functions directly. Do not run both on the same port.

### Environment variables

See [`.env.example`](.env.example). All values are server-side only; do not prefix them with `VITE_`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — | Primary Gemini audio and text extraction; server-only |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Primary Gemini Flash model |
| `GEMINI_MODEL_FALLBACK` | `gemini-3.5-flash-lite` | Gemini Flash-Lite fallback |
| `GROQ_API_KEY` | — | Groq Whisper speech fallback and Groq text fallback |
| `GROQ_STT_MODEL` | `whisper-large-v3` | Groq speech-to-text model |
| `GROQ_LLM_MODEL` | `openai/gpt-oss-20b` | Groq text model with strict JSON structured output |
| `STT_PROVIDER_ORDER` | `gemini,groq` | Comma-separated provider order; unknown names/duplicates are ignored |

## Implementation references actually fetched this session

Only these pages were fetched for this change. The two `ai.google.dev` URLs returned **HTTP 301** and redirected to Google AI Studio; the request/response shape was read at the redirect target. No live Gemini request was made.

- [generateContent REST reference](https://ai.google.dev/api/generate-content/generate-content) — 301 to AI Studio. Confirmed `POST /v1beta/models/{model}:generateContent`, `contents`, `systemInstruction`, `generationConfig.responseMimeType`, `generationConfig.responseSchema`, and `candidates[].content.parts[].text`.
- [Gemini thinking](https://ai.google.dev/gemini-api/docs/thinking) — 301 to AI Studio. Confirmed thinking levels `MINIMAL`/`LOW`/`MEDIUM`/`HIGH`/`XHIGH` and per-model support.
- [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration) — direct. Confirmed Hobby maximum 300 s with Fluid Compute; 60 s is valid.
- [Open-Meteo Flood API](https://open-meteo.com/en/docs/flood-api) — direct. Confirmed `river_discharge`, `start_date`/`end_date`, `past_days`, and archive availability from 1984.
- [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) — direct. Confirmed archive endpoint and `start_date`/`end_date`.
- [Open-Meteo forecast API](https://open-meteo.com/en/docs) — direct. Confirmed daily `precipitation_sum`, `past_days`, `forecast_days`, and `timezone`.

## Test and build

```bash
npm run typecheck
npm test
npm run build
```

Current local result: **146 tests in 7 files pass**; TypeScript passes; Vite production build succeeds. The build precaches 37 entries (1,034.19 KiB); JS is **435.15 kB (gzip 129.74 kB)** and CSS is **53.11 kB (gzip 13.54 kB)**.

The weather tests cover: a qualified peak 10 days ago, an active flood, flat and noisy-flat rivers, all-null river with rain-only, empty/NaN input, exact `2×` and `0.8×` boundaries, live URL shape, historical date ranges, 8 s timeout, malformed JSON, offline, cache age, and malformed cache.

## Privacy and safety

- Audio and transcripts are not stored by this app. The consent preference is the only voice-related localStorage value.
- Audio is sent to Gemini and, on fallback, Groq. Weather requests send only the selected upazila's coordinates to Open-Meteo; no symptom data is sent with them.
- Free-tier AI providers may use inputs to improve their products; the consent text says this and asks users not to speak personal details.
- Every risk number is a demo assumption marked `assumption: true`. See [`docs/rules-sources.md`](docs/rules-sources.md).
- Weather thresholds are **not validated** flood-science thresholds; they are a transparent MVP heuristic.

## Known limitations

- No clinical validation, clinician review, or claim that the output is medical advice.
- No live Gemini/audio round trip was possible in this workspace: `.env.local` has no `GEMINI_API_KEY`, and no microphone/audio fixture was available. Gemini paths are covered by mocked tests only.
- No Vercel CLI/auth/deployment verification was performed.
- The 2× GloFAS heuristic does not qualify the real June 2022 Sylhet Sadar or Sunamganj Sadar archive peaks, so the presets show an honest “no clear peak” note instead of a receding-flood status.
- No photo analysis yet; the photo card stays disabled for the next day.
- `npm audit` still reports 8 advisories (6 moderate, 2 critical). The two critical ones are dev-only in the Vitest toolchain and need Vitest 5; the two production moderates are in react-router 6 and need v7. No major upgrade was taken.
- No automated E2E suite; browser checks were manual/ad hoc against the dev server.
- Only 12 upazilas and 15 fictional clinics are seeded; no real facility or stock integration.
- Open-Meteo is a third-party browser request. The core symptom/risk flow still works offline, but weather needs a connection or a cached snapshot.

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for the current record and the remaining roadmap.
