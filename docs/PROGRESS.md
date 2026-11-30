# Progress and roadmap

Last updated: **2026-11-30**  
Day 1: **complete**  
Day 2: **code complete; real microphone/Gemini/Whisper round trip unverified**  
Day 3 weather context: **implemented and verified against live Open-Meteo; photo vision, Supabase heatmap, and real clinic data remain**  
Product: স্বাস্থ্য প্রহরী / Post-Flood Health Sentinel  
Mode: solo hackathon MVP, zero budget

## Status at a glance

| Area | Status | Evidence |
| --- | --- | --- |
| Core flow (home → symptoms → location → result) | Done | Browser QA at a 388 px preview viewport |
| Bangla-first UI | Done | User-facing copy in `src/i18n/bn.ts` |
| Explainable offline engine | Done | Pure TypeScript; **146 Vitest tests in 7 files pass** |
| Seed data (12 upazilas, 15 clinics, 3 scenarios) | Done | Typed JSON, demo labels |
| PWA / offline shell | Done | Build precaches 37 entries; `/api/*` excluded from precache and navigation fallback |
| Bangla voice intake | Code complete, real-mic caveat | Consent, recorder, Gemini/Groq intake, typed extraction, local fallback, chips |
| Voice/AI backend | Code complete | Stable Gemini `generateContent`, 15 s/10 s Gemini timeouts, 12 s Groq, 35 s server budget, 60 s function |
| Live/historical weather context | Done, real data verified | Open-Meteo forecast/archive/GloFAS; pure `deriveFloodContext`; cache and stale labels |
| Photo entry point | Visible, deliberately disabled | “শীঘ্রই আসছে” |
| Supabase heatmap / real clinic stock | Not started | Roadmap below |
| Clinical validation | Not done | Every engine and weather number marked `assumption: true` |

## Day 1 — completed

- Vite + React 18 + TypeScript strict + Tailwind, React Router.
- Mobile-first 360 px layout, sticky header, disclaimer strip, large targets, focus states, reduced motion.
- 21-symptom picker with `aria-pressed` and a sticky next action.
- 12 upazilas across Sylhet, Sunamganj, and Dhaka; optional nearest-seeded-upazila geolocation.
- Pure scoring engine: weights, condition thresholds, flood-exposure multipliers, rain bonus, danger rules, ranked explanations, actions.
- Diagnosis-safe wording throughout.
- 15 fictional clinics with ORS / IV saline / paracetamol / antibiotic stock and Bangla dates.
- Offline Leaflet map: no tile requests, circle markers only.
- Demo scenario drawer wired into `FloodContext`.
- localStorage persistence with sanitisation and restart.
- PWA manifest, icons, Workbox precache, offline fallback, self-hosted Bangla font.
- Rule-assumption documentation, roadmap, `.env.example`, `.gitignore`.

## Day 2 — voice intake and stable Gemini API

### Completed

- One-call `/api/voice-intake`: consent, recording UI, live timer, 30 s auto-stop, transcript, structured symptoms, removable chips, explicit confirmation.
- Gemini primary `gemini-3.8-flash`; Gemini fallback `gemini-3.5-flash-lite`; Groq Whisper speech fallback; Groq `openai/gpt-oss-20b` text fallback.
- Migrated **all Gemini calls** from the Interactions API beta to stable `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, with `x-goog-api-key`, inline audio, `systemInstruction`, and `generationConfig` JSON schema.
- Removed `Api-Revision`, `store`, body `model`, and `temperature`.
- Minimum supported thinking level per model: `LOW` for `gemini-3.8-flash` (no `MINIMAL` support), `MINIMAL` for `gemini-3.5-flash-lite`.
- Timeouts: Gemini primary 15 s, Gemini fallback 10 s, Groq text 12 s, Groq speech 7 s inside the chain, server total 35 s. No provider starts after the budget is exhausted.
- Client 40 s timeout, cancel button, Bangla progress states **“শুনছি…”** and **“লক্ষণ খুঁজছি…”**. A provider that returns a transcript but fails extraction produces HTTP 502 with the transcript; the client prefills the editable text box and tells the user.
- Typed extraction also has the 40 s abort, progress state, and cancel.
- Local deterministic extractor remains the no-key/offline fallback.
- Node runtime for `/api/voice-intake` and `/api/extract-symptoms` with `maxDuration: 60`.
- Tests cover provider order, timeouts, empty/invalid output, partial transcript, rate limits, and client behaviour.

### Still unverified

- No real Gemini audio request: this workspace has no `GEMINI_API_KEY`.
- No microphone or Bangla audio fixture, so MediaRecorder and real Whisper accuracy are not verified.
- No Vercel deployment/auth check.
- AI provider quality is not clinically evaluated; local keyword fallback misses dialect and indirect phrasing.

## Day 3 — real weather and flood context

### Completed

- `src/lib/weather.ts` fetches, in the browser:
  - Open-Meteo Forecast API for daily rain, `past_days=14`, `forecast_days=1`;
  - Open-Meteo Archive API for a selected historical date's previous 14 days;
  - Open-Meteo Flood API for GloFAS `river_discharge`, live `past_days=30` or a 30-day historical range.
- Pure `deriveFloodContext(series)`:
  - 30-day median baseline;
  - peak qualifies at `>= 2 × baseline`;
  - active when today is `>= 0.8 × peak`;
  - calendar `daysSinceFloodPeak`;
  - 7-day rain sum;
  - `river+rain` / `rain-only` / `unavailable`.
- `src/lib/weatherRules.ts` marks every threshold `assumption: true`. Documentation: `docs/rules-sources.md`.
- 8 s `AbortController` timeouts, shape validation, NaN-safe parsing, no UI throws.
- Per-upazila/date localStorage cache with `fetchedAt`; stale/offline data is labelled with its age in Bangla; no cache falls back to the selected demo scenario and says so.
- Result card **“আবহাওয়া ও বন্যার তথ্য”** with 7-day rain, plain-Bangla river status, basis, freshness, and required attribution **“Weather data by Open-Meteo.com”**.
- Historical date input and two June 2022 presets: Sylhet Sadar 2022-06-30 and Sunamganj Sadar 2022-06-29.
- Demo scenario switcher retained as explicit **“ডেমো মোড”**, source labels distinguish live, historical, cached, demo, and fallback.
- Weather fetch runs once when upazila/date changes; loading never blocks the result.
- Engine untouched: no changes under `src/engine`.

### Real Open-Meteo results (not mocked)

| Point | Date | 7-day rain | Latest | 30-day median | Observed max | Outcome |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Sylhet Sadar | 2022-06-30 | 149.9 mm | 19.46 | 18.72 | 24.94 (2022-06-20) | ratio 1.33×, no qualified 2× peak |
| Sunamganj Sadar | 2022-06-29 | 156.3 mm | 1,314.22 | 904.73 | 1,736.8 (2022-06-19) | ratio 1.92×, no qualified 2× peak |
| Sylhet Sadar | live 2026-11-30 | 2.1 mm | 5.82 | 6.65 | 7.99 (2026-11-01) | normal |
| Sunamganj Sadar | live 2026-11-30 | 0.2 mm | 298.23 | 355.05 | 429.53 (2026-11-01) | normal |

Browser verification: the live card rendered 2.1 mm and **স্বাভাবিক**; switching to the Sylhet historical preset rendered 149.9 mm and the honest no-2×-peak note with the real median/max/date.

### Known issue

The explicit 2× heuristic is stricter than the real GloFAS June 2022 ratios. The app does not lower the threshold or fake “বন্যা কমেছে — ১০ দিন আগে”; it shows the real numbers and suggests another upazila/date. A hydrologist should validate or replace the heuristic before any pilot.

## Remaining roadmap

### Day 4 — photo vision and community heatmap

1. Add a consent-gated skin-photo flow; do not store images by default.
2. Send a compressed image to a server-side vision provider with a closed-label schema; never diagnose.
3. Add Supabase (or equivalent) tables for anonymised symptom aggregates by upazila/date; no personal identifiers.
4. Add a simple heatmap/list with a minimum-cell-size privacy rule and “demo data” labelling until real reports exist.
5. Keep the offline path: photo analysis is optional and failure never blocks the core result.

### Day 5 — real facilities, validation, deployment

1. Replace fictional clinics with an authoritative facility registry and dated stock source.
2. Add “last verified” and stale-stock warnings.
3. Clinical review of every symptom weight, threshold, danger rule, and action string.
4. Hydrological review of the weather thresholds and GloFAS resolution.
5. Add automated E2E tests for the full flow, weather fallback, and offline path.
6. Run `npm audit`, triage advisories, and decide on major upgrades.
7. Deploy to Vercel, set server-only env vars, and verify a real typed extraction and, if a key/device are available, a real audio round trip.
8. Re-run the 3-minute demo with Wi-Fi off and a fresh browser profile.

## Verification commands

```bash
npm run typecheck
npm test
npm run build
git diff --stat -- src/engine   # must be empty
```

Current result: typecheck passes; **146/146 tests pass in 7 files**; build succeeds with 37 precache entries (1,034.19 KiB), JS 435.15 kB (gzip 129.74 kB), CSS 53.11 kB (gzip 13.54 kB).

## References fetched for this change

- [Gemini generateContent REST](https://ai.google.dev/api/generate-content/generate-content) — returned 301 to AI Studio; shape read at redirect target.
- [Gemini thinking](https://ai.google.dev/gemini-api/docs/thinking) — returned 301 to AI Studio; thinking levels read at redirect target.
- [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration) — direct.
- [Open-Meteo Flood API](https://open-meteo.com/en/docs/flood-api) — direct.
- [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) — direct.
- [Open-Meteo forecast API](https://open-meteo.com/en/docs) — direct.

No other documentation links are asserted in this file.

## Cross-cutting TODOs before any pilot

- Replace demo clinics and stock with an authoritative, dated source.
- Version the rule config and persist the rule version with each assessment.
- Add error monitoring and privacy-preserving analytics only after a data-protection review.
- Add automated E2E coverage.
- Re-run `npm audit` and triage advisories.
