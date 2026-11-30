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
- Gemini model chain: `gemini-3.8-flash` primary → `gemini-3.6-flash` mid → `gemini-3.5-flash-lite` → Groq Whisper. A **fast** HTTP 500/503 gets one retry after 800 ms; a slow 500/503 or a timeout moves down the chain. If the primary is still silent after 4 s, the next Gemini model starts in parallel; the first valid answer wins, but a primary that lands within 500 ms is preferred. Set `GEMINI_MODEL_MID=` (empty) to skip the mid model.
- Gemini now uses the stable **`POST /v1beta/models/{model}:generateContent`** API with inline audio, `systemInstruction`, and a JSON `responseSchema`. The old Interactions API beta path, `Api-Revision`, Gemini `store`/body `model`, and Gemini `temperature` were removed.
- Gemini 3 thinking is set to the **minimum supported level**: `LOW` for `gemini-3.8-flash` (it does not support `MINIMAL`) and `MINIMAL` for `gemini-3.6-flash` and `gemini-3.5-flash-lite`.
- Provider timeouts: Gemini primary **8 s**, mid **6 s**, Lite **8 s**, Groq text **8 s**, server total **35 s**. Retry sleeps count against the same budget. No provider starts after the budget is gone. A per-process breaker marks a Gemini model cooling for **120 s** after a 500/503 or timeout, skips it for new requests, and admits one probe after the window. The client aborts at **40 s** and offers a cancel button.
- Dev-only diagnostics: send `x-voice-debug: 1` (non-production or `DEBUG_VOICE=1`). `debug.attempts` lists each model/status, `debug.answeredBy` names the model that finally answered (`gemini:<model>` or `groq:<model>`) or `null`, and `debug.breakers` shows each Gemini model's `closed` / `open` / `half_open` state with its remaining cooldown. The metadata never includes audio, transcript, or raw provider bodies.
- Typed extraction also gets the 40 s client timeout, a **“লক্ষণ খুঁজছি…”** progress state, and a cancel button.
- Extracted symptoms appear as removable chips. **Nothing is merged until the user taps “নির্বাচিত লক্ষণে যোগ করুন”**; the app never auto-advances.
- If the LLM returns symptoms, the deterministic extractor may find additional ones from the transcript. Those are shown separately as **not pre-selected** suggestions under “আপনি কি এগুলোও বোঝাতে চেয়েছেন?”; tapping one adds it to the removable chips. If the LLM fails or returns no symptoms, local results behave as ordinary chips. Risk is still computed only after explicit confirmation.
- Offline and API-failure fallback: a deterministic Bangla extractor runs on the phone. It tolerates documented ASR misspellings and romanized Bangla (for example `jor`, `bomi bhab`, `matha betha`, `patla paikhana`) with conservative unique-best fuzzy matching. Typed text and the normal icon picker keep working without a network.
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
             ├─ Gemini 3.8 Flash (audio + JSON schema, 8 s; one fast 500/503 retry)
             ├─ Gemini 3.6 Flash (audio + JSON schema, 6 s; hedged after primary 4 s)
             ├─ Gemini 3.5 Flash-Lite (audio + JSON schema, 8 s)
             └─ Groq Whisper → Gemini/Groq text extraction (8 s)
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

### Tolerant symptom extraction

The local extractor combines four conservative layers: exact Bangla phrases, documented ASR confusions, romanized Bangla/English spellings, and a pure phonetic skeleton with unique-best token-level Levenshtein matching. The skeleton maps `ী→ি`, `ূ→ু`, `ণ→ন`, `শ/ষ→স`, `য়→য`, `ড়→র`, `ঢ়→ঢ`, removes hasanta/nukta/chandrabindu/zero-width characters, treats `ও/ো` and `অ/ো` leniently, and collapses doubled Bangla consonants. Latin input is lower-cased, stripped of punctuation and repeated letters (`jorrr→jor`).

Fuzzy matching is deliberately narrow. A token needs a unique best match, at least 3 characters, and is never matched if it is a function/common word. Distance is at most 1 for lengths 3–5 and at most 2 for lengths 6+. Single-token fuzzy matching starts at 5 letters: shorter symptoms such as `ঘা`, `কাটা`, `বমি`, `ফোলা`, `রাশ`, and `পুজ` rely on exact/ASR spellings instead. A multi-token phrase must contain at least one exact anchor token. This prevents `ঘাটে`→`ঘায়ে` and `চায়ে`→`ঘায়ে` style collisions.

Negation applies to exact and fuzzy matches, including Bangla and romanized forms (`নেই`, `না`, `nei`, `nai`, `na`, `no`, `not`). `বুমি নেই`, `বুমি হচ্ছে না`, and `bomi hochhe na` select nothing. Bare `বমি` is a nausea cue only when the clause does not describe actual vomiting; `বমি হচ্ছে` maps to `persistent_vomiting` only, while `বমি ভাব` maps to `nausea`.

Deliberately uncertain mappings are not guessed. **`জোর` alone is not fever** (it commonly means force/emphasis); it is mapped only when the surrounding phrase is clearly `জ্বর`. `জর` is exact-only so `জরুরি` does not match. `পুজ`/`পুঁজ`/`রাশ` are exact-word only, so `পুজোয়`, `পুঁজি`, and `রাশি` do not become pus or rash. `জল`, `বল`, `ভালো`, `কথা`, `বাস`, `ঘাটে`, `ফুলে`, and similar high-collision words are stopwords for fuzzy matching. `ভমি`/`বোমি` are included as reasonably certain ASR variants in a vomiting context; a vague sound alone is left in `unmapped`. Where no ASR variant was reasonably certain, notably for `long_water_exposure`, the dictionary keeps the exact/romanized phrases rather than inventing one. Bare `rokto` was removed so `rokto group` is not treated as bleeding.

The extractor's regression suite has **92 positive** misspelled/Banglish/mixed-script/negation/multi-symptom cases and **90 unrelated Bangla/Banglish false-positive cases**; all 90 extract no symptoms and no unmapped phrases. If a future rule causes a false positive, tighten the rule rather than deleting the test.

## Stack

- Vite 6 + React 18 + TypeScript (strict)
- Tailwind CSS 3
- React Router 6
- `vite-plugin-pwa` / Workbox
- React Leaflet + Leaflet (no tile layer)
- Vitest
- zod for server response validation
- Vercel Functions: Node.js runtime for `/api/voice-intake` and `/api/extract-symptoms`; Edge for the legacy `/api/transcribe`
- Google Gemini `generateContent`: `gemini-3.8-flash` primary, `gemini-3.6-flash` mid, `gemini-3.5-flash-lite` fallback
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

At least one provider key is required. Set both keys to exercise the intended Gemini primary → Gemini mid → Gemini Flash-Lite → Groq order. Weather works without any key.

`npm run dev` serves both the Vite app and the API. A development-only Vite middleware converts Node requests to Web `Request` objects and calls the same handlers used by the deployed Functions.

**Runtime choice:** `/api/voice-intake` is Node.js with `maxDuration: 60`; the provider loop is capped at **35 s** in code. `/api/extract-symptoms` is also Node with `maxDuration: 60`. Vercel's current Hobby duration limit is 300 s with Fluid Compute; 60 s is valid and is what this project uses. The legacy `/api/transcribe` stays on Edge.

Optional alternative: `npx vercel dev` serves the `api/` functions directly. Do not run both on the same port.

### Environment variables

See [`.env.example`](.env.example). All values are server-side only; do not prefix them with `VITE_`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — | Primary Gemini audio and text extraction; server-only |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Primary Gemini Flash model |
| `GEMINI_MODEL_MID` | `gemini-3.6-flash` | Mid Gemini model; set empty to skip |
| `GEMINI_MODEL_FALLBACK` | `gemini-3.5-flash-lite` | Gemini Flash-Lite fallback |
| `GROQ_API_KEY` | — | Groq Whisper speech fallback and Groq text fallback |
| `GROQ_STT_MODEL` | `whisper-large-v3` | Groq speech-to-text model |
| `GROQ_LLM_MODEL` | `openai/gpt-oss-20b` | Groq text model with strict JSON structured output |
| `STT_PROVIDER_ORDER` | `gemini,groq` | Comma-separated provider order; unknown names/duplicates are ignored |

## Implementation references actually fetched this session

These pages were fetched for the voice/model changes. The two `ai.google.dev` URLs returned **HTTP 301** and redirected to Google AI Studio; the request/response shape was read at the redirect target. A live Gemini audio request was also made with a synthesized Bangla WAV through the real `/api/voice-intake` handler; see the live result in Known limitations.

- [generateContent REST reference](https://ai.google.dev/api/generate-content/generate-content) — 301 to AI Studio. Confirmed `POST /v1beta/models/{model}:generateContent`, `contents`, `systemInstruction`, `generationConfig.responseMimeType`, `generationConfig.responseSchema`, and `candidates[].content.parts[].text`.
- [Gemini thinking](https://ai.google.dev/gemini-api/docs/thinking) — 301 to AI Studio. Confirmed thinking levels `MINIMAL`/`LOW`/`MEDIUM`/`HIGH`/`XHIGH` and per-model support.
- [Gemini 3.6 Flash model page](https://aistudio.google.com/docs/models/gemini-3.6-flash) — direct AI Studio. Confirmed audio is a supported input alongside text/image/video/PDF, and structured outputs are supported.
- [Gemini pricing](https://aistudio.google.com/docs/pricing#gemini-3.6-flash) — direct AI Studio. Confirmed a free tier for `gemini-3.8-flash`, `gemini-3.6-flash`, and `gemini-3.5-flash-lite` input/output.
- [Gemini deprecations](https://aistudio.google.com/docs/deprecations) — direct AI Studio. Confirmed `gemini-3.6-flash` is listed as released 2026-07-21 with no shutdown date.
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

Current local result: **362 tests in 9 files pass**; TypeScript passes; Vite production build succeeds. The build precaches 37 entries (1,050.56 KiB); JS is **451.35 kB (gzip 134.73 kB)** and CSS is **53.67 kB (gzip 13.62 kB)**.

The weather tests cover: a qualified peak 10 days ago, an active flood, flat and noisy-flat rivers, all-null river with rain-only, empty/NaN input, exact `2×` and `0.8×` boundaries, live URL shape, historical date ranges, 8 s timeout, malformed JSON, offline, cache age, and malformed cache.

## Privacy and safety

- Audio and transcripts are not stored by this app. The consent preference is the only voice-related localStorage value.
- Audio is sent to Gemini and, on fallback, Groq. Weather requests send only the selected upazila's coordinates to Open-Meteo; no symptom data is sent with them.
- Free-tier AI providers may use inputs to improve their products; the consent text says this and asks users not to speak personal details.
- Every risk number is a demo assumption marked `assumption: true`. See [`docs/rules-sources.md`](docs/rules-sources.md).
- Weather thresholds are **not validated** flood-science thresholds; they are a transparent MVP heuristic.

## Known limitations

- No clinical validation, clinician review, or claim that the output is medical advice.
- Live Gemini audio was tested once with a synthesized Bangla WAV (public TTS, not a microphone): `"আমার জ্বর আর বমি হচ্ছে"` returned `fever` + `persistent_vomiting`. Before the latency hardening, the observed chain was primary 503 → primary retry timeout → mid timeout → `gemini-3.5-flash-lite` answered in 1.6 s; `answeredBy` was `gemini:gemini-3.5-flash-lite`. The current policy uses one fast retry, 8/6/8 s timeouts, a 120 s per-model breaker, and the 4 s hedge. Groq audio and browser microphone capture remain covered by mocked tests/manual checks, not a live round trip.
- The breaker is per server process, not a shared store. On serverless platforms each warm instance learns independently, and a cold instance starts with a closed breaker.
- No Vercel CLI/auth/deployment verification was performed.
- The 2× GloFAS heuristic does not qualify the real June 2022 Sylhet Sadar or Sunamganj Sadar archive peaks, so the presets show an honest “no clear peak” note instead of a receding-flood status.
- No photo analysis yet; the photo card stays disabled for the next day.
- `npm audit` still reports 8 advisories (6 moderate, 2 critical). The two critical ones are dev-only in the Vitest toolchain and need Vitest 5; the two production moderates are in react-router 6 and need v7. No major upgrade was taken.
- No automated E2E suite; browser checks were manual/ad hoc against the dev server.
- Only 12 upazilas and 15 fictional clinics are seeded; no real facility or stock integration.
- Open-Meteo is a third-party browser request. The core symptom/risk flow still works offline, but weather needs a connection or a cached snapshot.

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for the current record and the remaining roadmap.
