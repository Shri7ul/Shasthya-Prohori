export const MAX_RECORDING_SECONDS = 30;
export const MAX_AUDIO_BYTES = 1_572_864; // 1.5 MiB, matches the API cap
export const WAV_SAMPLE_RATE = 16_000;
/** Peak amplitude below roughly -40 dBFS is treated as no usable mic signal. */
export const DEFAULT_SILENCE_PEAK_THRESHOLD = 0.01;

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
] as const;

export function pickRecorderMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof MediaRecorder.isTypeSupported !== 'function') return null;
  return MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

export function fileExtensionForMime(mime: string): string {
  const base = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/mp4') return 'mp4';
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mpeg' || base === 'audio/mp3') return 'mp3';
  if (base === 'audio/wav' || base === 'audio/x-wav') return 'wav';
  return 'webm';
}

export function isVoiceRecordingSupported(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  if (!window.isSecureContext) return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && pickRecorderMimeType() !== null;
}

export interface AudioLevels {
  peak: number;
  rms: number;
}

export interface TranscodedWav {
  blob: Blob;
  levels: AudioLevels;
  durationSeconds: number;
}

/** Measure the decoded mono PCM before deciding whether anything was spoken. */
export function measureAudioLevels(samples: Float32Array): AudioLevels {
  let peak = 0;
  let sumSquares = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const value = samples[index] ?? 0;
    peak = Math.max(peak, Math.abs(value));
    sumSquares += value * value;
  }
  return {
    peak,
    rms: samples.length > 0 ? Math.sqrt(sumSquares / samples.length) : 0,
  };
}

export function isPcmSilent(
  levels: Pick<AudioLevels, 'peak'>,
  threshold = DEFAULT_SILENCE_PEAK_THRESHOLD,
): boolean {
  return levels.peak < threshold;
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}

export function encodeWavPcm16(
  samples: Float32Array,
  sampleRate = WAV_SAMPLE_RATE,
): ArrayBuffer {
  const bytesPerSample = 2;
  const dataLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index] ?? 0));
    view.setInt16(44 + index * bytesPerSample, Math.round(sample * 32767), true);
  }

  return buffer;
}

/**
 * Decode whatever MediaRecorder produced, then resample to the 16 kHz mono
 * PCM WAV that every supported provider can read. This runs on every browser,
 * not only iOS, so Gemini never has to decode WebM/Opus itself.
 */
export async function transcodeToWav16kDetailed(blob: Blob): Promise<TranscodedWav> {
  const encoded = await blob.arrayBuffer();
  const decodeContext = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeContext.decodeAudioData(encoded);
  } finally {
    void decodeContext.close().catch(() => undefined);
  }

  const frameCount = Math.ceil(decoded.duration * WAV_SAMPLE_RATE);
  if (!Number.isFinite(frameCount) || frameCount <= 0) {
    throw new Error('Audio could not be decoded.');
  }

  const offline = new OfflineAudioContext(1, frameCount, WAV_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);

  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);
  const wav = encodeWavPcm16(samples, WAV_SAMPLE_RATE);
  return {
    blob: new Blob([wav], { type: 'audio/wav' }),
    levels: measureAudioLevels(samples),
    durationSeconds: rendered.duration,
  };
}

export async function transcodeToWav16k(blob: Blob): Promise<Blob> {
  return (await transcodeToWav16kDetailed(blob)).blob;
}
