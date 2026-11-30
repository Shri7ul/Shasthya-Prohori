#!/usr/bin/env node
// Opt-in, real-audio comparison. It calls provider modules directly (never the
// public API), prints no keys/audio, and writes only sample transcripts under
// the gitignored samples/ directory.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { SYMPTOM_IDS } from '../src/engine/types.ts';
import { extractSymptomsLocal } from '../src/engine/localExtraction.ts';
import { characterErrorRate } from '../src/lib/sttMetrics.ts';
import { DEFAULT_GEMINI_MODEL, DEFAULT_GEMINI_MODEL_FALLBACK } from '../server/gemini.ts';
import { geminiVoiceIntake, transcribeWithGroq } from '../server/voiceProviders.ts';

const SAMPLES_DIR = 'samples';
const REFS_PATH = join(SAMPLES_DIR, 'refs.json');
const RESULTS_PATH = join(SAMPLES_DIR, 'results.md');
const DEFAULT_DELAY_MS = 12_000;

const MIME_BY_EXTENSION = {
  '.webm': 'audio/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/m4a',
  '.mp4': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.aiff': 'audio/aiff',
  '.l16': 'audio/l16',
  '.alaw': 'audio/alaw',
  '.mulaw': 'audio/mulaw',
};

for (const file of ['.env.local', '.env']) {
  if (!existsSync(file) || typeof process.loadEnvFile !== 'function') continue;
  try {
    process.loadEnvFile(file);
  } catch {
    // A malformed local env file is not fatal for this diagnostic script.
  }
}

function key(name) {
  return (process.env[name] ?? '').trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanCell(value) {
  return String(value ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim() || '-';
}

function loadReferences() {
  if (!existsSync(REFS_PATH)) return null;
  try {
    const parsed = JSON.parse(readFileSync(REFS_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function referenceFor(refs, name) {
  const raw = refs[name];
  if (typeof raw === 'string') return { reference: raw, expected: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.reference !== 'string') return null;
  return {
    reference: raw.reference,
    expected: Array.isArray(raw.expected)
      ? raw.expected.filter((id) => typeof id === 'string' && SYMPTOM_IDS.includes(id))
      : [],
  };
}

function sampleFiles() {
  if (!existsSync(SAMPLES_DIR)) return [];
  return readdirSync(SAMPLES_DIR)
    .filter((name) => MIME_BY_EXTENSION[extname(name).toLowerCase()])
    .sort((left, right) => left.localeCompare(right));
}

function delayMs() {
  const raw = process.env.COMPARE_DELAY_MS ?? process.env.SAMPLE_DELAY_MS;
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_DELAY_MS;
}

function average(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

const geminiKey = key('GEMINI_API_KEY');
const groqKey = key('GROQ_API_KEY');
const files = sampleFiles();
const refs = loadReferences();

if (!geminiKey || !groqKey) {
  console.log('NOT RUN: GEMINI_API_KEY and GROQ_API_KEY are both required for the provider comparison.');
  process.exit(0);
}
if (files.length === 0) {
  console.log('NOT RUN: no audio samples found in samples/.');
  console.log('Add short Bangla recordings plus samples/refs.json, then run `npm run compare:stt`.');
  process.exit(0);
}
if (!refs) {
  console.log('NOT RUN: samples/refs.json is missing or invalid.');
  process.exit(0);
}

const scored = files
  .map((name) => ({ name, ref: referenceFor(refs, name) }))
  .filter((entry) => entry.ref !== null);
if (scored.length === 0) {
  console.log('NOT RUN: refs.json has no reference transcript for the audio files in samples/.');
  process.exit(0);
}

const models = {
  primary: (process.env.GEMINI_MODEL ?? '').trim() || DEFAULT_GEMINI_MODEL,
  fallback: (process.env.GEMINI_MODEL_FALLBACK ?? '').trim() || DEFAULT_GEMINI_MODEL_FALLBACK,
  groq: (process.env.GROQ_STT_MODEL ?? '').trim() || 'whisper-large-v3',
};
const pause = delayMs();

const rows = [];
const scores = new Map([
  ['Gemini primary', []],
  ['Gemini fallback', []],
  ['Groq Whisper', []],
]);
const symptomTotals = new Map([
  ['Gemini primary', { tp: 0, predicted: 0, expected: 0 }],
  ['Gemini fallback', { tp: 0, predicted: 0, expected: 0 }],
  ['Groq Whisper', { tp: 0, predicted: 0, expected: 0 }],
]);
let hadError = false;
let firstRequest = true;

async function waitForSlot() {
  if (firstRequest) {
    firstRequest = false;
    return;
  }
  if (pause > 0) await sleep(pause);
}

async function run(label, reference, expected, operation) {
  await waitForSlot();
  try {
    const transcript = await operation();
    const normalized = String(transcript ?? '').trim();
    const predicted = extractSymptomsLocal(normalized).symptoms;
    const cer = characterErrorRate(reference, normalized);
    scores.get(label).push(cer);

    if (expected.length > 0) {
      const expectedSet = new Set(expected);
      const predictedSet = new Set(predicted);
      const totals = symptomTotals.get(label);
      totals.expected += expectedSet.size;
      totals.predicted += predictedSet.size;
      for (const id of expectedSet) if (predictedSet.has(id)) totals.tp += 1;
    }

    rows.push({
      sample: '',
      provider: label,
      reference,
      expected,
      transcript: normalized,
      cer,
      symptoms: predicted,
    });
    return normalized;
  } catch (error) {
    hadError = true;
    const message = error instanceof Error ? error.message : 'provider failed';
    rows.push({
      sample: '',
      provider: label,
      reference,
      expected,
      transcript: 'ERROR: ' + message,
      cer: null,
      symptoms: [],
    });
    return null;
  }
}

for (const [index, entry] of scored.entries()) {
  const { name, ref } = entry;
  const path = join(SAMPLES_DIR, name);
  const mime = MIME_BY_EXTENSION[extname(name).toLowerCase()];
  const bytes = new Uint8Array(readFileSync(path));
  const rowStart = rows.length;

  await run('Gemini primary', ref.reference, ref.expected, () =>
    geminiVoiceIntake(bytes, mime, geminiKey, models.primary).then((result) => result.transcript),
  );
  await run('Gemini fallback', ref.reference, ref.expected, () =>
    geminiVoiceIntake(bytes, mime, geminiKey, models.fallback).then((result) => result.transcript),
  );
  await run('Groq Whisper', ref.reference, ref.expected, () =>
    transcribeWithGroq(bytes, mime, groqKey, models.groq),
  );

  for (let row = rowStart; row < rows.length; row += 1) {
    rows[row].sample = String(index + 1) + '. ' + name;
  }
}

const lines = [];
lines.push('# STT provider comparison');
lines.push('');
lines.push('- Gemini primary: `' + models.primary + '`');
lines.push('- Gemini fallback: `' + models.fallback + '`');
lines.push('- Groq Whisper: `' + models.groq + '`');
lines.push('- CER normalization: NFC, punctuation/zero-width removed, whitespace collapsed, lowercased.');
lines.push('- Symptom IDs in this table come from the same deterministic local matcher for every provider, so the comparison isolates transcription quality.');
lines.push('- Averages exclude failed calls (ERROR rows); precision/recall use only samples with an `expected` array.');
lines.push('- Hardcoded spacing between requests reduces free-tier 429s; set `COMPARE_DELAY_MS=0` only if your quota allows it.');
lines.push('');
lines.push('| Sample | Provider | Reference | Transcript | CER | Expected IDs | Predicted IDs |');
lines.push('| --- | --- | --- | --- | ---: | --- | --- |');
for (const row of rows) {
  const cer = row.cer === null ? '-' : row.cer.toFixed(3);
  const expected = row.expected.length > 0 ? row.expected.join(', ') : '-';
  const symptoms = row.symptoms.length > 0 ? row.symptoms.join(', ') : '-';
  lines.push(
    '| ' + cleanCell(row.sample) + ' | ' + row.provider + ' | ' +
    cleanCell(row.reference) + ' | ' + cleanCell(row.transcript) + ' | ' + cer +
    ' | ' + expected + ' | ' + symptoms + ' |',
  );
}
lines.push('');
lines.push('## Averages');
lines.push('');
lines.push('| Provider | Avg CER | Precision | Recall |');
lines.push('| --- | ---: | ---: | ---: |');
let anyExpected = false;
for (const [label] of scores) {
  const avg = average(scores.get(label));
  const totals = symptomTotals.get(label);
  const precision = totals.predicted === 0 ? null : totals.tp / totals.predicted;
  const recall = totals.expected === 0 ? null : totals.tp / totals.expected;
  if (totals.expected > 0) anyExpected = true;
  lines.push(
    '| ' + label + ' | ' + (avg === null ? '-' : avg.toFixed(3)) + ' | ' +
    (precision === null ? '-' : precision.toFixed(3)) + ' | ' +
    (recall === null ? '-' : recall.toFixed(3)) + ' |',
  );
}
lines.push('');
if (!anyExpected) {
  lines.push('Symptom precision/recall are not scored because `refs.json` has no `expected` arrays.');
}
if (hadError) {
  lines.push('');
  lines.push('Some provider calls failed. Re-run with a smaller batch or after the free-tier window resets.');
}

writeFileSync(RESULTS_PATH, lines.join('\n') + '\n', 'utf8');
console.log(lines.join('\n'));
console.log('');
console.log('Wrote ' + RESULTS_PATH + ' (' + files.length + ' sample(s)).');
if (hadError) {
  console.error('Some provider calls failed; see ERROR rows in ' + RESULTS_PATH + '.');
  if (process.env.COMPARE_STRICT === '1') process.exit(1);
}
