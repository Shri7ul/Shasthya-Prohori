# স্বাস্থ্য প্রহরী · Post-Flood Health Sentinel

A Bangla-first, offline-capable PWA that helps flood-affected communities in Bangladesh understand post-flood health risk and find nearby clinic stock. Built as a solo hackathon MVP; **Day 1 scope only**.

> **এটি রোগ নির্ণয় নয়, আগাম সতর্কতা মাত্র। জরুরি হলে এখনই হাসপাতালে যান।**  
> This is not a diagnosis, only an early warning. In an emergency, go to a hospital now.

## Why this exists

After floods, dengue, dehydration from diarrhoea, and skin infections rise at the same time that roads, power, and connectivity are unreliable. The app is designed for a 360 px Android phone, in Bangla, with large touch targets and no dependency on a network for the core flow.

## What works today

- Home → symptom picker → district/upazila → explainable risk result.
- 21 symptoms across dengue, dehydration, and skin infection.
- Transparent client-side scoring with per-condition reasons and medical-safe Bangla wording.
- Overall Low / Medium / High result; danger signs elevate the overall result to High.
- What-to-do-now list and the nearest 3 demo clinics with ORS / IV saline / paracetamol / antibiotic stock.
- Offline map made from Leaflet circle markers only: **no online tile requests**, so it still works without a connection.
- Demo scenario switcher (normal, 2022 Sylhet week 2, active flood) for showing exposure multipliers.
- Installable PWA with Workbox precache; app shell, fonts, seed data, and icons are cached (37 unique precache entries).
- Voice input and skin-photo capture are deliberately visible but disabled with **“শীঘ্রই আসছে”** (coming soon).

## Stack

- Vite 6 + React 18 + TypeScript (strict)
- Tailwind CSS 3
- React Router 6
- `vite-plugin-pwa` / Workbox
- React Leaflet + Leaflet (no tile layer)
- Vitest
- Self-hosted Noto Sans Bengali via `@fontsource/noto-sans-bengali`

No backend, API key, analytics, or third-party network request is used in this Day 1 build.

## Run locally

Tested with Node `v24.18.0` and npm `11.16.0`; Node 20+ should work.

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm test           # vitest run
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

The app is mobile-first. Use a 360–430 px viewport in DevTools for the intended layout.

## Verify offline behaviour (important)

The Vite **dev** server is not a valid offline test because its module graph is not precached. Test the production build:

1. `npm run build`
2. `npm run preview -- --host 127.0.0.1 --port 4173`
3. Open `http://127.0.0.1:4173/` and wait until the service worker is active.
4. In DevTools → Application → Service Workers, confirm the app is controlled. Under Cache Storage you should see a Workbox precache (37 unique entries) with the app shell, fonts, icons, and `/seed/*.json`.
5. Stop the preview server (or set DevTools Network to **Offline**) and hard-reload. Navigate Home → Symptoms → Location → Result.

Expected: the full flow, seed data, Bangla font, and map markers still render; no request leaves the origin. During this build the production preview was loaded, the preview server was stopped, a hard navigation to `/symptoms` and `/result` still rendered from the service worker, and a cached JS asset returned HTTP 200 from Cache Storage.

## Demo script (about 2 minutes)

1. Open the app on a phone-width viewport. Point out the persistent disclaimer and the “অফলাইনেও চলে” badge.
2. Tap **শুরু করুন** / the symptom CTA.
3. Pick **জ্বর**, **মাথাব্যথা**, **শরীরে লাল দাগ**, and **অতিরিক্ত দুর্বলতা**. The danger sign demonstrates why the overall card turns red.
4. Choose **সিলেট → গোলাপগঞ্জ**.
5. Show the risk card, the numbered reasons, the “what to do now” list, and the numbered clinic map + stock chips.
6. Open **ডেমো** in the header and switch to **সক্রিয় বন্যা** to show how context changes the explanation. Switch back to **বন্যার ২য় সপ্তাহ** for the intended demo.
7. Reload with the network off to prove the offline path.

## Safety and demo-data rules

- Every score weight, threshold, exposure multiplier, rain bonus, and danger-sign rule is an **assumption** in `src/engine/rules.config.ts`. Each is marked `assumption: true` and `source: "TODO: validate against WHO/DGHS guidance"`.
- **No clinical citation is claimed.** The numbers are demo heuristics, not validated medical guidance. See [`docs/rules-sources.md`](docs/rules-sources.md).
- The app says **“ডেঙ্গুর ঝুঁকি বেশি”**, never “আপনার ডেঙ্গু হয়েছে”.
- All 15 clinics are fictional demo entries (`seed: true`) and are labelled **“ডেমো ডেটা”**. Do not use their stock or locations for real care.
- There is no data upload, account, or analytics. Flow state is stored in `localStorage`; a small IndexedDB helper exists for future offline use but is not required by the Day 1 flow.

## Structure

```text
src/
  components/   IconPicker, RiskCard, ClinicList, ClinicMap, ScenarioSwitcher, Disclaimer, StepIndicator
  pages/        Home, Symptoms, Location, Result
  engine/       pure TypeScript scoring + rules + tests
  data/         typed seed JSON (upazilas, clinics, scenarios)
  lib/          flow context, geo helpers, storage
  i18n/         all user-facing Bangla copy and formatters
public/         icons and favicon
scripts/        deterministic PNG icon generator
docs/           rule assumptions and Day 1→5 progress
```

## Day 1 limits / not done

- No voice transcription, photo analysis, weather API, community reports, heatmap, or backend.
- Only 12 upazilas and 15 fictional clinics are seeded; no real facility or stock integration.
- Risk logic has not been clinically validated and must not be used for real triage.
- No automated browser/E2E suite yet; offline behaviour was manually verified against the production preview.
- `npm audit` reports 8 advisories (6 moderate, 2 critical). The 2 critical are in the Vitest dev toolchain; 2 moderate affect the production tree via `react-router` 6 and need a major upgrade to clear. Not triaged in the Day 1 timebox.
- Map is a deliberately minimal, non-interactive offline schematic, not a basemap.

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for the Day 2–5 plan.
