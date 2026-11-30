import { useEffect, useRef, useState } from 'react';
import {
  coerceExtraction,
  extractSymptomsLocal,
  isSymptomId,
} from '../engine/localExtraction';
import {
  SYMPTOM_IDS,
  type ExtractionConfidence,
  type SymptomExtraction,
  type SymptomId,
} from '../engine/types';
import { bn, formatBnNumber, symptomCopy } from '../i18n/bn';
import {
  MAX_AUDIO_BYTES,
  MAX_RECORDING_SECONDS,
  fileExtensionForMime,
  isPcmSilent,
  isVoiceRecordingSupported,
  pickRecorderMimeType,
  transcodeToWav16kDetailed,
  type AudioLevels,
} from '../lib/audio';
import { readJson, writeJson } from '../lib/storage';

const CONSENT_KEY = 'shasthya-prohori.voice-consent.v1';
const MAX_TEXT_CHARS = 1000;
const REQUEST_TIMEOUT_MS = 40_000;
const MIN_RECORDING_MS = 3_000;
const STOP_TAIL_MS = 300;
const VOICE_DEBUG = import.meta.env.DEV;

type Phase = 'idle' | 'requesting' | 'recording' | 'uploading';
type NoticeTone = 'info' | 'success' | 'warning' | 'error';

interface Notice {
  readonly tone: NoticeTone;
  readonly text: string;
}

interface VoiceInputProps {
  readonly selected: readonly SymptomId[];
  readonly onMerge: (symptoms: readonly SymptomId[]) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function apiErrorCode(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const error = value.error;
  if (!isRecord(error) || typeof error.code !== 'string') return null;
  return error.code;
}

interface VoiceResult {
  readonly transcript: string;
  readonly extraction: SymptomExtraction;
}

function partialTranscriptFrom(value: unknown): string {
  if (!isRecord(value) || typeof value.transcript !== 'string') return '';
  return value.transcript.trim().slice(0, MAX_TEXT_CHARS);
}

function voiceResultFrom(value: unknown): VoiceResult | null {
  if (!isRecord(value) || typeof value.transcript !== 'string') return null;
  const transcript = value.transcript.trim();
  if (!transcript) {
    return {
      transcript: '',
      extraction: { symptoms: [], unmapped: [], confidence: 'low' },
    };
  }
  const extraction = coerceExtraction(value);
  if (!extraction) return null;
  return { transcript, extraction };
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function messageForApiCode(code: string | null): string {
  if (code === 'too_large') return bn.voice.tooLarge;
  if (code === 'rate_limited') return bn.voice.rateLimited;
  if (code === 'not_configured') return bn.voice.notConfigured;
  if (code === 'empty_transcript') return bn.voice.emptyTranscript;
  if (code === 'output_invalid') return bn.voice.outputInvalid;
  if (code === 'blocked') return bn.voice.blocked;
  if (code === 'provider_error') return bn.voice.providerError;
  return bn.voice.upstream;
}

function logVoiceDebug(value: unknown): void {
  if (!VOICE_DEBUG || !isRecord(value) || !isRecord(value.debug)) return;
  // Server diagnostics contain metadata only, never transcript or audio content.
  console.debug('[voice-intake] diagnostics', value.debug);
}

function microphoneErrorMessage(error: unknown): string {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? (error as { name?: unknown }).name
      : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return bn.voice.permissionDenied;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return bn.voice.noMic;
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return bn.voice.micBusy;
  }
  return bn.voice.recError;
}

function noticeClass(tone: NoticeTone): string {
  const base = 'rounded-xl border px-3 py-2.5 text-[11px] font-semibold leading-relaxed';
  if (tone === 'success') return base + ' border-teal-200 bg-teal-50 text-teal-900';
  if (tone === 'warning') return base + ' border-amber-200 bg-amber-50 text-amber-950';
  if (tone === 'error') return base + ' border-red-200 bg-red-50 text-red-900';
  return base + ' border-slate-200 bg-slate-50 text-slate-700';
}

export default function VoiceInput({ selected, onMerge }: VoiceInputProps) {
  const [isOnline, setIsOnline] = useState<boolean>(
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  );
  const [consent, setConsent] = useState<boolean>(() => readJson<boolean>(CONSENT_KEY, false));
  const [showConsent, setShowConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [inputLevel, setInputLevel] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [staged, setStaged] = useState<SymptomId[]>([]);
  const [suggestions, setSuggestions] = useState<SymptomId[]>([]);
  const [unmapped, setUnmapped] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<ExtractionConfidence | null>(null);
  const [alreadySelected, setAlreadySelected] = useState<SymptomId[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [manualAdd, setManualAdd] = useState<SymptomId | ''>('');
  const [voiceSupported] = useState(() => isVoiceRecordingSupported());

  const mountedRef = useRef(true);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const recordedMsRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const processingAbortRef = useRef<AbortController | null>(null);
  const processingCancelledRef = useRef(false);
  const extractionAbortRef = useRef<AbortController | null>(null);
  const extractionCancelledRef = useRef(false);

  function clearTimer(): void {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function clearStopTimer(): void {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }

  function stopLevelMeter(): void {
    if (levelRafRef.current !== null) {
      window.cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    analyserRef.current = null;
    const context = audioContextRef.current;
    audioContextRef.current = null;
    if (context && context.state !== 'closed') {
      void context.close().catch(() => undefined);
    }
    if (mountedRef.current) setInputLevel(0);
  }

  function startLevelMeter(stream: MediaStream): void {
    if (typeof AudioContext === 'undefined') return;
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.7;
      context.createMediaStreamSource(stream).connect(analyser);
      audioContextRef.current = context;
      analyserRef.current = analyser;
      void context.resume().catch(() => undefined);

      const data = new Uint8Array(analyser.fftSize);
      let lastPaint = 0;
      const tick = (timestamp: number): void => {
        if (analyserRef.current !== analyser || !mountedRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sumSquares = 0;
        for (let index = 0; index < data.length; index += 1) {
          const sample = ((data[index] ?? 128) - 128) / 128;
          sumSquares += sample * sample;
        }
        if (timestamp - lastPaint >= 80) {
          lastPaint = timestamp;
          const rms = Math.sqrt(sumSquares / data.length);
          setInputLevel(Math.min(1, rms * 8));
        }
        levelRafRef.current = window.requestAnimationFrame(tick);
      };
      levelRafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // The meter is optional; recording still works without Web Audio.
      stopLevelMeter();
    }
  }

  function stopStream(): void {
    stopLevelMeter();
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      streamRef.current = null;
    }
  }

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
      processingCancelledRef.current = true;
      processingAbortRef.current?.abort();
      extractionCancelledRef.current = true;
      extractionAbortRef.current?.abort();
      clearTimer();
      clearStopTimer();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // Ignore teardown races.
        }
      }
      stopStream();
    };
  }, []);

  useEffect(() => {
    if (phase !== 'recording' || seconds < MAX_RECORDING_SECONDS) return;
    setNotice({ tone: 'info', text: bn.voice.limitReached });
    stopRecording();
  }, [phase, seconds]);

  function fallbackFromTranscript(textOverride?: string): boolean {
    const text = (textOverride ?? transcript).trim().slice(0, MAX_TEXT_CHARS);
    if (!text) return false;
    if (text !== transcript) setTranscript(text);
    applyResult(extractSymptomsLocal(text), true);
    return true;
  }

  function cancelProcessing(): void {
    processingCancelledRef.current = true;
    processingAbortRef.current?.abort();
    setPhase('idle');
    setNotice({ tone: 'info', text: bn.voice.processingCancelled });
  }

  async function uploadAudio(
    blob: Blob,
    mimeType: string,
    recordedMs: number | null,
  ): Promise<void> {
    setPhase('uploading');
    processingCancelledRef.current = false;
    const controller = new AbortController();
    processingAbortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let uploadBlob = blob;
    let uploadMime = mimeType;
    let levels: AudioLevels | null = null;

    try {
      setNotice({ tone: 'info', text: bn.voice.preparing });
      try {
        // Always send 16 kHz mono PCM WAV. Chrome's WebM/Opus is not one of
        // Gemini's documented audio formats, even when the upload succeeds.
        const wav = await transcodeToWav16kDetailed(blob);
        if (wav.blob.size > MAX_AUDIO_BYTES) {
          setNotice({ tone: 'error', text: bn.voice.tooLarge });
          return;
        }
        if (wav.blob.size > 0) {
          uploadBlob = wav.blob;
          uploadMime = 'audio/wav';
          levels = wav.levels;
        }
      } catch {
        // Keep the original; the server still maps every supported MIME.
      }

      if (!mountedRef.current || processingCancelledRef.current || controller.signal.aborted) {
        return;
      }
      if (levels && isPcmSilent(levels)) {
        setNotice({ tone: 'error', text: bn.voice.noSignal });
        return;
      }
      setNotice({ tone: 'info', text: bn.voice.findingSymptoms });
      const form = new FormData();
      form.append('audio', uploadBlob, 'voice.' + fileExtensionForMime(uploadMime));
      if (recordedMs !== null) form.append('durationMs', String(recordedMs));
      const headers: Record<string, string> = { accept: 'application/json' };
      if (VOICE_DEBUG) headers['x-voice-debug'] = '1';
      const response = await fetch('/api/voice-intake', {
        method: 'POST',
        body: form,
        headers,
        signal: controller.signal,
      });
      const payload = await readPayload(response);
      logVoiceDebug(payload);
      if (!mountedRef.current || processingCancelledRef.current) return;
      if (!response.ok) {
        const partial = partialTranscriptFrom(payload);
        if (partial) {
          fallbackFromTranscript(partial);
          setNotice({ tone: 'warning', text: bn.voice.partialTranscript });
        } else {
          // A structured error is definitive: show its own copy instead of
          // silently reusing an older transcript from the text box.
          setNotice({ tone: 'error', text: messageForApiCode(apiErrorCode(payload)) });
        }
        return;
      }

      const result = voiceResultFrom(payload);
      if (!result) {
        const partial = partialTranscriptFrom(payload);
        if (partial) {
          fallbackFromTranscript(partial);
          setNotice({ tone: 'warning', text: bn.voice.partialTranscript });
        } else {
          setNotice({ tone: 'error', text: bn.voice.upstream });
        }
        return;
      }

      const clipped =
        result.transcript.length > MAX_TEXT_CHARS
          ? result.transcript.slice(0, MAX_TEXT_CHARS)
          : result.transcript;
      setTranscript(clipped);
      const llmSymptoms = result.extraction.symptoms.length > 0;
      applyResult(
        llmSymptoms ? result.extraction : extractSymptomsLocal(clipped),
        false,
        clipped,
        llmSymptoms,
      );
      if (!clipped) {
        setNotice({ tone: 'warning', text: bn.voice.emptyTranscript });
      } else {
        setNotice({ tone: 'success', text: bn.voice.intakeDone });
      }
    } catch {
      if (!mountedRef.current || processingCancelledRef.current) return;
      if (controller.signal.aborted) {
        if (!fallbackFromTranscript()) {
          setNotice({ tone: 'error', text: bn.voice.clientTimeout });
        }
        return;
      }
      if (!fallbackFromTranscript()) {
        setNotice({ tone: 'error', text: bn.voice.upstream });
      }
    } finally {
      window.clearTimeout(timeout);
      if (processingAbortRef.current === controller) processingAbortRef.current = null;
      if (mountedRef.current) setPhase('idle');
    }
  }

  function cancelExtraction(): void {
    extractionCancelledRef.current = true;
    extractionAbortRef.current?.abort();
    setExtracting(false);
    setNotice({ tone: 'info', text: bn.voice.processingCancelled });
  }

  function stopRecording(): void {
    clearTimer();
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      stopStream();
      setPhase('idle');
      setSeconds(0);
      return;
    }
    if (stopTimerRef.current !== null) return;

    const startedAt = startedAtRef.current;
    const elapsedMs = startedAt === null ? seconds * 1000 : Date.now() - startedAt;
    if (elapsedMs < MIN_RECORDING_MS) {
      cancelledRef.current = true;
      setNotice({ tone: 'warning', text: bn.voice.tooShort });
      recorder.stop();
      return;
    }

    recordedMsRef.current = elapsedMs + STOP_TAIL_MS;
    // Keep capturing briefly after the stop tap so the final syllable is not cut.
    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }, STOP_TAIL_MS);
  }

  function cancelRecording(): void {
    cancelledRef.current = true;
    clearTimer();
    clearStopTimer();
    recordedMsRef.current = null;
    setNotice({ tone: 'info', text: bn.voice.cancelled });
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
      return;
    }
    stopStream();
    setPhase('idle');
    setSeconds(0);
  }

  async function startRecording(consentOverride = false): Promise<void> {
    if (phase !== 'idle') return;
    if (!isOnline) {
      setNotice({ tone: 'error', text: bn.voice.offlineHint });
      return;
    }
    if (!consent && !consentOverride) {
      setShowConsent(true);
      return;
    }
    if (!window.isSecureContext) {
      setNotice({ tone: 'error', text: bn.voice.insecure });
      return;
    }
    if (!voiceSupported) {
      setNotice({ tone: 'error', text: bn.voice.unsupported });
      return;
    }

    setSuggestions([]);
    const mimeType = pickRecorderMimeType();
    if (!mimeType) {
      setNotice({ tone: 'error', text: bn.voice.unsupported });
      return;
    }

    setPhase('requesting');
    setNotice(null);
    setSummary(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      setInputLevel(0);
      startLevelMeter(stream);

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        clearTimer();
        clearStopTimer();
        stopStream();
        mediaRecorderRef.current = null;
        startedAtRef.current = null;
        const recordedMs = recordedMsRef.current;
        recordedMsRef.current = null;
        const chunks = chunksRef.current;
        chunksRef.current = [];
        if (!mountedRef.current) return;
        setPhase('idle');
        setSeconds(0);
        if (cancelledRef.current) {
          cancelledRef.current = false;
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
        if (blob.size === 0) {
          setNotice({ tone: 'error', text: bn.voice.empty });
          return;
        }
        if (blob.size > MAX_AUDIO_BYTES) {
          setNotice({ tone: 'error', text: bn.voice.tooLarge });
          return;
        }
        void uploadAudio(blob, recorder.mimeType || mimeType, recordedMs);
      };

      recorder.onerror = () => {
        cancelledRef.current = true;
        clearTimer();
        clearStopTimer();
        startedAtRef.current = null;
        recordedMsRef.current = null;
        stopStream();
        if (mountedRef.current) {
          setPhase('idle');
          setNotice({ tone: 'error', text: bn.voice.recError });
        }
      };

      startedAtRef.current = Date.now();
      recordedMsRef.current = null;
      recorder.start(250);
      setPhase('recording');
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((previous) => Math.min(previous + 1, MAX_RECORDING_SECONDS));
      }, 1000);
    } catch (error) {
      clearStopTimer();
      startedAtRef.current = null;
      recordedMsRef.current = null;
      stopStream();
      if (mountedRef.current) {
        setPhase('idle');
        setNotice({ tone: 'error', text: microphoneErrorMessage(error) });
      }
    }
  }

  function onTranscriptChange(value: string): void {
    setTranscript(value);
    setStaged([]);
    setSuggestions([]);
    setUnmapped([]);
    setConfidence(null);
    setAlreadySelected([]);
    setSummary(null);
    setNotice(null);
  }

  function applyResult(
    result: SymptomExtraction,
    usedLocal: boolean,
    sourceText = transcript,
    allowSuggestions = !usedLocal,
  ): void {
    const existing = new Set(selected);
    const fresh = result.symptoms.filter((id) => !existing.has(id));
    const already = result.symptoms.filter((id) => existing.has(id));
    setStaged(fresh);
    setAlreadySelected(already);
    setUnmapped(result.unmapped);
    setConfidence(result.confidence);

    // Only the LLM answer is authoritative. The local extractor's extra finds
    // are unselected suggestions that the user must tap; it never stages them.
    if (!usedLocal && allowSuggestions && result.symptoms.length > 0 && sourceText.trim()) {
      const local = extractSymptomsLocal(sourceText.trim().slice(0, MAX_TEXT_CHARS));
      setSuggestions(local.symptoms.filter((id) => !existing.has(id) && !result.symptoms.includes(id)));
    } else {
      setSuggestions([]);
    }

    if (usedLocal) {
      setNotice({
        tone: 'warning',
        text: isOnline ? bn.voice.localFallback : bn.voice.offlineLocal,
      });
    } else {
      setNotice(null);
    }

    if (fresh.length > 0) {
      setSummary(bn.voice.found(formatBnNumber(fresh.length, 0)));
    } else if (result.symptoms.length > 0) {
      setSummary(bn.voice.allAlready);
    } else {
      setSummary(bn.voice.none);
    }
  }

  async function runExtraction(): Promise<void> {
    const text = transcript.trim();
    if (!text) {
      setNotice({ tone: 'error', text: bn.voice.invalidText });
      return;
    }
    if (text.length > MAX_TEXT_CHARS) {
      setNotice({ tone: 'error', text: bn.voice.textTooLong });
      return;
    }

    setExtracting(true);
    extractionCancelledRef.current = false;
    setStaged([]);
    setSuggestions([]);
    setUnmapped([]);
    setConfidence(null);
    setAlreadySelected([]);
    setSummary(null);
    setNotice(null);

    const controller = new AbortController();
    extractionAbortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let result: SymptomExtraction | null = null;
    let usedLocal = false;
    let llmReturnedSymptoms = false;

    try {
      if (isOnline) {
        try {
          const response = await fetch('/api/extract-symptoms', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text }),
            signal: controller.signal,
          });
          if (response.ok) {
            result = coerceExtraction(await readPayload(response));
          }
        } catch {
          result = null;
        }
      }

      if (extractionCancelledRef.current || !mountedRef.current) return;
      llmReturnedSymptoms = Boolean(result && result.symptoms.length > 0);
      if (!result) {
        result = extractSymptomsLocal(text);
        usedLocal = true;
      } else if (!llmReturnedSymptoms) {
        // The provider answered but found nothing: show local chips normally,
        // not as unselected suggestions.
        result = extractSymptomsLocal(text);
      }

      if (!mountedRef.current) return;
      applyResult(result, usedLocal, text, llmReturnedSymptoms && !usedLocal);
    } finally {
      window.clearTimeout(timeout);
      if (extractionAbortRef.current === controller) extractionAbortRef.current = null;
      if (mountedRef.current) setExtracting(false);
    }
  }

  function confirmMerge(): void {
    if (staged.length === 0) return;
    onMerge(staged);
    setNotice({
      tone: 'success',
      text: bn.voice.merged(formatBnNumber(staged.length, 0)),
    });
    setStaged([]);
    setSuggestions([]);
    setSummary(null);
  }

  function addSuggestedSymptom(id: SymptomId): void {
    setSuggestions((previous) => previous.filter((item) => item !== id));
    if (selected.includes(id)) {
      setAlreadySelected((previous) => (previous.includes(id) ? previous : [...previous, id]));
      setSummary(bn.voice.allAlready);
      return;
    }
    setStaged((previous) => (previous.includes(id) ? previous : [...previous, id]));
    setSummary(null);
  }

  function addManualSymptom(): void {
    if (!manualAdd) return;
    const id = manualAdd;
    setManualAdd('');
    setSuggestions((previous) => previous.filter((item) => item !== id));
    if (selected.includes(id) || staged.includes(id)) {
      setAlreadySelected((previous) =>
        previous.includes(id) ? previous : [...previous, id],
      );
      setSummary(bn.voice.allAlready);
      return;
    }
    setStaged((previous) => [...previous, id]);
    setSummary(null);
  }

  const timerText = bn.voice.timer(
    formatBnNumber(seconds, 0),
    formatBnNumber(MAX_RECORDING_SECONDS, 0),
  );
  const secureContext = typeof window !== 'undefined' && window.isSecureContext;
  const onlineBadgeClass = isOnline
    ? 'shrink-0 rounded-full bg-teal-100 px-2 py-1 text-[9px] font-black text-teal-800'
    : 'shrink-0 rounded-full bg-slate-200 px-2 py-1 text-[9px] font-black text-slate-600';

  return (
    <section className="surface-card p-4" aria-labelledby="voice-title">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span aria-hidden="true" className="mt-0.5 text-2xl">{bn.voice.emoji}</span>
          <div className="min-w-0">
            <h2 id="voice-title" className="text-base font-black text-ink">{bn.voice.title}</h2>
            <p className="mt-0.5 text-[11px] font-semibold leading-relaxed text-slate-600">
              {bn.voice.subtitle}
            </p>
          </div>
        </div>
        <span className={onlineBadgeClass}>
          {isOnline ? bn.voice.online : bn.voice.offline}
        </span>
      </div>

      {!isOnline ? (
        <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-slate-700">
          {bn.voice.offlineHint}
        </p>
      ) : null}

      {!secureContext ? (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-amber-950">
          {bn.voice.insecure}
        </p>
      ) : !voiceSupported ? (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-amber-950">
          {bn.voice.unsupported}
        </p>
      ) : null}

      {showConsent && !consent ? (
        <div className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-3">
          <p className="text-xs font-black text-teal-950">{bn.voice.consentTitle}</p>
          <p className="mt-1 text-[11px] font-semibold leading-relaxed text-teal-900">
            {bn.voice.consentBody}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                writeJson(CONSENT_KEY, true);
                setConsent(true);
                setShowConsent(false);
                void startRecording(true);
              }}
              className="btn-secondary !border-teal-700/30 !bg-teal-700 !text-white"
            >
              {bn.voice.consentAccept}
            </button>
            <button
              type="button"
              onClick={() => setShowConsent(false)}
              className="btn-secondary"
            >
              {bn.voice.consentCancel}
            </button>
          </div>
        </div>
      ) : null}

      {phase === 'recording' ? (
        <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3">
          <div className="flex items-center gap-2" role="status" aria-live="polite">
            <span aria-hidden="true" className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            <p className="text-xs font-black text-red-900">{bn.voice.listening}</p>
            <p className="ml-auto text-[11px] font-bold tabular-nums text-red-800">{timerText}</p>
          </div>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-red-800">
              <span>{bn.voice.level}</span>
              <span className="tabular-nums">{formatBnNumber(Math.round(inputLevel * 100), 0)}%</span>
            </div>
            <div
              role="meter"
              aria-label={bn.voice.levelA11y}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(inputLevel * 100)}
              className="mt-1 h-2 overflow-hidden rounded-full bg-red-200"
            >
              <div
                aria-hidden="true"
                className="h-full rounded-full bg-red-600 transition-[width] duration-75"
                style={{ width: `${Math.round(inputLevel * 100)}%` }}
              />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={stopRecording} className="btn-secondary !border-red-300 !text-red-900">
              {bn.voice.stop}
            </button>
            <button type="button" onClick={cancelRecording} className="btn-secondary">
              {bn.voice.cancel}
            </button>
          </div>
          <p className="mt-2 text-[10px] font-semibold text-red-800">{bn.voice.maxHint}</p>
        </div>
      ) : phase === 'uploading' ? (
        <div className="mt-3 rounded-2xl border border-teal-200 bg-teal-50 p-3" role="status" aria-live="polite">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-600" />
            <p className="text-xs font-black text-teal-950">{bn.voice.findingSymptoms}</p>
          </div>
          <button type="button" onClick={cancelProcessing} className="btn-secondary mt-2 w-full">
            {bn.voice.cancelProcessing}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void startRecording()}
          disabled={!isOnline || !voiceSupported || phase !== 'idle'}
          aria-busy={phase === 'requesting'}
          className="btn-primary mt-3 !min-h-[48px] !text-sm"
        >
          <span aria-hidden="true">🎙️</span>
          {phase === 'requesting' ? bn.voice.requesting : bn.voice.record}
        </button>
      )}

      <p className="mt-2 text-[10px] font-semibold leading-relaxed text-slate-500">
        {bn.voice.minHint}
      </p>

      <div className="mt-4 rounded-2xl border border-teal-900/10 bg-teal-50/40 p-3">
        <label htmlFor="voice-transcript" className="text-xs font-black text-teal-950">
          {bn.voice.typeLabel}
        </label>
        <textarea
          id="voice-transcript"
          aria-label={bn.voice.textA11y}
          value={transcript}
          onChange={(event) => onTranscriptChange(event.target.value)}
          maxLength={MAX_TEXT_CHARS}
          rows={4}
          placeholder={bn.voice.typePlaceholder}
          className="mt-2 w-full resize-y rounded-xl border border-teal-900/15 bg-white px-3 py-2.5 text-sm font-semibold leading-relaxed text-ink outline-none placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
        />
        <p className="mt-1.5 text-[10px] font-semibold leading-relaxed text-slate-500">
          {bn.voice.typeHint}
        </p>
        {extracting ? (
          <div
            className="mt-3 rounded-2xl border border-teal-200 bg-teal-50 p-3"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-600" />
              <p className="text-xs font-black text-teal-950">{bn.voice.findingSymptoms}</p>
            </div>
            <button type="button" onClick={cancelExtraction} className="btn-secondary mt-2 w-full">
              {bn.voice.cancelProcessing}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void runExtraction()}
            disabled={transcript.trim().length === 0}
            className="btn-primary mt-3 !min-h-[48px] !text-sm"
          >
            <span aria-hidden="true">🔎</span>
            {bn.voice.extract}
          </button>
        )}
      </div>

      <div aria-live="polite" aria-atomic="true" className="mt-3 space-y-2">
        {notice ? <p className={noticeClass(notice.tone)}>{notice.text}</p> : null}
        {summary ? (
          <p className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-teal-900">
            {summary}
          </p>
        ) : null}
        {alreadySelected.length > 0 ? (
          <p className="text-[11px] font-semibold leading-relaxed text-slate-600">
            {bn.voice.alreadySelected(alreadySelected.map((id) => symptomCopy[id].label).join(', '))}
          </p>
        ) : null}
        {unmapped.length > 0 ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-amber-950">
            {bn.voice.unmapped(unmapped.join(' · '))}
          </p>
        ) : null}
        {confidence ? (
          <p className="text-[10px] font-semibold text-slate-500">
            {bn.voice.confidenceLabel}: {bn.voice.confidence[confidence]}
          </p>
        ) : null}
      </div>

      {staged.length > 0 ? (
        <div className="mt-3">
          <div className="flex flex-wrap gap-1.5">
            {staged.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setStaged((previous) => previous.filter((item) => item !== id))}
                aria-label={bn.voice.remove(symptomCopy[id].label)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-teal-700/20 bg-white px-3 text-[11px] font-bold text-teal-900 transition hover:border-red-300 hover:text-red-800"
              >
                <span aria-hidden="true">{symptomCopy[id].emoji}</span>
                {symptomCopy[id].label}
                <span aria-hidden="true" className="text-slate-400">×</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={confirmMerge} className="btn-primary mt-3 !min-h-[48px] !text-sm">
            {bn.voice.confirm}
          </button>
        </div>
      ) : null}

      {suggestions.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-teal-700/30 bg-teal-50/60 p-3">
          <p className="text-[11px] font-black leading-relaxed text-teal-950">
            {bn.voice.suggestionsTitle}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold leading-relaxed text-teal-900/80">
            {bn.voice.suggestionsHint}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => addSuggestedSymptom(id)}
                aria-label={bn.voice.suggestionAdd(symptomCopy[id].label)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-dashed border-teal-700/40 bg-white px-3 text-[11px] font-bold text-teal-900 transition hover:border-teal-700 hover:bg-teal-50"
              >
                <span aria-hidden="true" className="text-teal-700">+</span>
                <span aria-hidden="true">{symptomCopy[id].emoji}</span>
                {symptomCopy[id].label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <select
          value={manualAdd}
          onChange={(event) => {
            const value = event.target.value;
            setManualAdd(isSymptomId(value) ? value : '');
          }}
          aria-label={bn.voice.addFromList}
          className="min-h-[46px] flex-1 rounded-2xl border border-teal-900/15 bg-white px-3 text-xs font-bold text-ink outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
        >
          <option value="">{bn.voice.addFromList}</option>
          {SYMPTOM_IDS.map((id) => (
            <option key={id} value={id}>
              {symptomCopy[id].label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={addManualSymptom}
          disabled={!manualAdd}
          className="btn-secondary min-h-[46px] shrink-0 !text-xs"
        >
          {bn.voice.add}
        </button>
      </div>
    </section>
  );
}
