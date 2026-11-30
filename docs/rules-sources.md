# Rule assumptions and validation status

**Status: not clinically validated. Every engine threshold and weather heuristic below is a demo assumption; the observed Open-Meteo values in §5 are real archive readings, not assumptions.**

The Day 1 engine is intentionally transparent. Weights, thresholds, exposure multipliers, the rain bonus, and danger-sign rules all live in [`src/engine/rules.config.ts`](../src/engine/rules.config.ts). Each numeric rule carries:

```ts
assumption: true
source: 'TODO: validate against WHO/DGHS guidance'
```

No specific WHO, DGHS, or journal citation is asserted by this repository. The labels below only record what must be reviewed before any real-world use. The score is an early-warning heuristic, not a diagnosis, triage protocol, or treatment recommendation.

## 1. Symptom weights

Scores are the sum of the selected symptom weights, multiplied by the condition's exposure multiplier and then rounded to one decimal.

### Dengue (max unadjusted base score 25)

| Symptom id | Bangla label | Weight |
| --- | --- | ---: |
| `fever` | জ্বর | 3 |
| `headache` | মাথাব্যথা | 1 |
| `eye_pain` | চোখের পেছনে ব্যথা | 1 |
| `muscle_joint_pain` | পেশি বা গিঁটে ব্যথা | 1 |
| `rash` | শরীরে লাল দাগ | 1 |
| `nausea` | বমি ভাব | 1 |
| `persistent_vomiting` | বারবার বমি | 4 |
| `severe_abdominal_pain` | তীব্র পেটব্যথা | 4 |
| `bleeding` | নাক/দাঁত বা অন্য রক্তপাত | 5 |
| `lethargy` | অতিরিক্ত দুর্বলতা | 4 |

### Dehydration / diarrhoeal illness (max unadjusted base score 19)

| Symptom id | Bangla label | Weight |
| --- | --- | ---: |
| `diarrhoea` | পাতলা পায়খানা | 3 |
| `nausea` | বমি ভাব | 1 |
| `persistent_vomiting` | বারবার বমি | 2 |
| `thirst_dry_mouth` | তীব্র তেষ্টা / শুকনো মুখ | 2 |
| `sunken_eyes` | চোখ বসে যাওয়া | 3 |
| `low_urine` | প্রস্রাব কমে যাওয়া | 3 |
| `lethargy` | অতিরিক্ত দুর্বলতা | 4 |
| `dizziness` | মাথা ঘোরা | 1 |

### Skin infection (max unadjusted base score 14)

| Symptom id | Bangla label | Weight |
| --- | --- | ---: |
| `skin_wound` | কাটা বা ক্ষত | 2 |
| `skin_redness_spreading` | লালচে দাগ ছড়াচ্ছে | 3 |
| `skin_pus` | ক্ষতে পুঁজ | 3 |
| `skin_itching` | চুলকানি | 1 |
| `skin_swelling` | ফুলে যাওয়া | 2 |
| `fever` | জ্বর | 1 |
| `long_water_exposure` | দীর্ঘ সময় পানিতে থাকা | 2 |

## 2. Risk thresholds

| Rule | Value | Meaning |
| --- | ---: | --- |
| `mediumMin` | 4 | Score ≥ 4 and < 9 → medium |
| `highMin` | 9 | Score ≥ 9 → high |
| Low | < 4 | low |

These thresholds are the same for all three conditions. They have not been calibrated against outcomes or a clinical dataset.

## 3. Flood exposure multipliers

| Condition | Flood active | 0–7 days | 7–21 days | 22–42 days | Baseline |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dengue | 1.0 | — | 1.3 | 1.2 | 1.0 |
| Dehydration | 1.3 | 1.3 | 1.15 | 1.0 | 1.0 |
| Skin infection | 1.3 | 1.3 | 1.15 | 1.0 | 1.0 |

Implementation detail: for dengue, `7–21 days` is `minDays: 7, maxDays: 21`; the `0–7` dehydration/skin band is `0–7`. For dehydration and skin infection, a `floodActive` context takes precedence over the day bands; dengue has no flood-active multiplier. See [`src/engine/exposure.ts`](../src/engine/exposure.ts) for precedence.

## 4. Rain bonus

| Rule | Value |
| --- | ---: |
| `rain7dMm` threshold | > 100 mm in the last 7 days |
| Bonus | +0.1 multiplier, once, to every condition with an active symptom score |

This is a demo stand-in for vector-breeding and water-contamination context. It is not a validated rainfall threshold.

## 5. Weather-derived flood context

Day 3 replaces the default scenario with a live/historical Open-Meteo-derived context. The engine still receives the same three-field `FloodContext`; the weather layer only decides those values.

All numeric weather rules live in [`src/lib/weatherRules.ts`](../src/lib/weatherRules.ts) and carry `assumption: true`:

| Rule | Value | What it controls | Assumption |
| --- | ---: | --- | --- |
| `baselineWindowDays` | 30 | Median baseline window before the latest reading | 30 days is a convenient demo window, not a catchment-specific low-flow period |
| `peakMultiplier` | 2 | A GloFAS daily discharge must be at least 2× the baseline to count as a flood peak | 2× is an arbitrary, transparent MVP heuristic |
| `activeFraction` | 0.8 | Today counts as “flood active” when it is at least 0.8× the qualified peak | Not a hydrological recession curve |
| `risingFraction` | 1.2 | River wording says “বাড়ছে” only above 1.2× baseline at the observed high | Wording helper only; it does not change the engine |
| `rainWindowDays` | 7 | Rain bonus input comes from the last 7 calendar days | Matches the engine's rain-bonus window, not a validated flood-rain threshold |

### Data and derivation

- Forecast rain: Open-Meteo Forecast API, daily `precipitation_sum`, `past_days=14`, `forecast_days=1`, `timezone=Asia/Dhaka`.
- Historical rain: Open-Meteo Archive API, the 14 calendar days ending on the selected date.
- River: Open-Meteo Flood API, daily GloFAS `river_discharge`, live `past_days=30` or the 30 calendar days ending on the selected date.
- Baseline: median of valid discharge values in the 30 days before the latest reading.
- Peak: maximum valid discharge in the last 30 days; it qualifies only when `peak >= 2 × baseline`.
- `daysSinceFloodPeak`: calendar days from the qualified peak to the latest reading.
- `floodActive`: a qualified peak exists and the latest reading is `>= 0.8 × peak`.
- `rain7dMm`: sum of the last 7 calendar days of valid rain, rounded to 0.1 mm.
- Basis: `river+rain` when river values are usable, `rain-only` when only rain is usable, otherwise `unavailable`.
- Missing, null, NaN, malformed JSON, timeout, or offline data never throws; the UI falls back to stale cache, then to an explicitly labelled demo scenario.

### Observed real data and a known limitation

Real archive queries on 2026-11-30 found:

| Point | Date | 7-day rain | Latest discharge | 30-day median | Observed max | Ratio |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Sylhet Sadar | 2022-06-30 | 149.9 mm | 19.46 | 18.72 | 24.94 (2022-06-20) | 1.33× |
| Sunamganj Sadar | 2022-06-29 | 156.3 mm | 1,314.22 | 904.73 | 1,736.8 (2022-06-19) | 1.92× |

Both real presets fail the explicit 2× condition. The UI therefore shows the real median, observed maximum, and date, says that no 2× peak was found, and suggests another upazila/date. It does **not** relabel the river as receding or lower the threshold to make the preset look better. This is a deliberate honesty deviation, not a bug fix.

Open-Meteo data is CC BY and the UI must keep the exact attribution **“Weather data by Open-Meteo.com”** with a link. GloFAS values are grid-cell modelled discharge, not a local gauge reading, and must not be presented as an official flood warning.

## 6. Danger signs

A danger rule fires when **all** required symptoms are selected. Any fired danger rule forces the **overall** result to High; individual condition cards keep their own score-based level.

| Rule id | Required symptom(s) | User-facing label |
| --- | --- | --- |
| `persistent_vomiting` | `persistent_vomiting` | বারবার বমি |
| `severe_abdominal_pain` | `severe_abdominal_pain` | তীব্র পেটব্যথা |
| `bleeding` | `bleeding` | রক্তপাত |
| `lethargy` | `lethargy` | অতিরিক্ত দুর্বলতা বা অচেতন ভাব |
| `diarrhoea_with_sunken_eyes` | `diarrhoea` + `sunken_eyes` | পাতলা পায়খানা সঙ্গে চোখ বসে যাওয়া |
| `diarrhoea_with_low_urine` | `diarrhoea` + `low_urine` | পাতলা পায়খানা সঙ্গে প্রস্রাব কমে যাওয়া |

## 7. Validation plan before any pilot

1. **Clinical review.** A Bangladeshi physician reviews every symptom label, weight, threshold, danger rule, and action string. Record reviewer name, date, and changes.
2. **Source mapping.** Map each rule to current WHO dengue guidance, WHO/UNICEF diarrhoea and dehydration guidance, and DGHS national dengue/flood health guidance. Replace the TODO string with a precise edition/section/link only after review.
3. **Case vignettes.** Build a test set of clinically reviewed vignettes (including co-morbidities and pregnancy) and check sensitivity for danger signs; do not optimise only for accuracy.
4. **Local-language review.** A native Bangla speaker and a community health worker check comprehension, especially “risk” versus “diagnosis” wording.
5. **Data validation.** Replace fictional clinics and stock with an authoritative facility registry and a dated stock source; add an explicit “last verified” field and stale-data warning.
6. **Versioning.** Version the rules config and persist the rule version with each assessment for auditability.
7. **Safety review.** Keep the persistent disclaimer, add a “not for emergencies” path, and ensure 999 / local emergency guidance is visible.
8. **Hydrological review.** A Bangladeshi hydrologist or FFWC analyst reviews the 30-day median window, 2× peak multiplier, 0.8× active fraction, GloFAS grid resolution, and the decision to show “no clear peak” when the rule fails. Replace the assumptions only after that review; do not tune them to make a demo preset look better.

## 8. What this file is not

- Not a citation list.
- Not evidence that the weights match WHO or DGHS guidance.
- Not medical advice.
- Not a substitute for a clinician's assessment.
