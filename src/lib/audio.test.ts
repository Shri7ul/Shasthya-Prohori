import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SILENCE_PEAK_THRESHOLD,
  WAV_SAMPLE_RATE,
  encodeWavPcm16,
  fileExtensionForMime,
  isPcmSilent,
  measureAudioLevels,
  pickRecorderMimeType,
} from './audio';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pickRecorderMimeType', () => {
  it('uses the first supported recorder format', () => {
    vi.stubGlobal(
      'MediaRecorder',
      class {
        static isTypeSupported(type: string): boolean {
          return type === 'audio/mp4';
        }
      },
    );
    expect(pickRecorderMimeType()).toBe('audio/mp4');
  });

  it('returns null when no candidate is supported', () => {
    vi.stubGlobal(
      'MediaRecorder',
      class {
        static isTypeSupported(): boolean {
          return false;
        }
      },
    );
    expect(pickRecorderMimeType()).toBeNull();
  });
});

describe('fileExtensionForMime', () => {
  it('maps browser MIME strings to filenames', () => {
    expect(fileExtensionForMime('audio/webm;codecs=opus')).toBe('webm');
    expect(fileExtensionForMime('audio/mp4')).toBe('mp4');
    expect(fileExtensionForMime('audio/ogg;codecs=opus')).toBe('ogg');
    expect(fileExtensionForMime('audio/wav')).toBe('wav');
  });
});

describe('WAV encoding', () => {
  it('writes a correct mono 16 kHz PCM WAV header and sample count', () => {
    const samples = new Float32Array([0, 0.5, -1]);
    const wav = new Uint8Array(encodeWavPcm16(samples));
    const view = new DataView(wav.buffer);

    expect(wav.byteLength).toBe(44 + samples.length * 2);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(String.fromCharCode(...wav.subarray(8, 12))).toBe('WAVE');
    expect(String.fromCharCode(...wav.subarray(12, 16))).toBe('fmt ');
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(WAV_SAMPLE_RATE);
    expect(view.getUint32(28, true)).toBe(WAV_SAMPLE_RATE * 2);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(String.fromCharCode(...wav.subarray(36, 40))).toBe('data');
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(16384);
    expect(view.getInt16(48, true)).toBe(-32767);
  });

  it('honours a custom sample rate in both header fields', () => {
    const wav = new Uint8Array(encodeWavPcm16(new Float32Array([0.25]), 8_000));
    const view = new DataView(wav.buffer);
    expect(view.getUint32(24, true)).toBe(8_000);
    expect(view.getUint32(28, true)).toBe(16_000);
  });
});

describe('audio levels and silence detection', () => {
  it('computes peak and RMS from PCM samples', () => {
    const levels = measureAudioLevels(new Float32Array([0, 0.5, -0.5]));
    expect(levels.peak).toBeCloseTo(0.5, 6);
    expect(levels.rms).toBeCloseTo(Math.sqrt(1 / 6), 6);
  });

  it('treats an empty buffer as silent', () => {
    expect(measureAudioLevels(new Float32Array())).toEqual({ peak: 0, rms: 0 });
    expect(isPcmSilent({ peak: 0 })).toBe(true);
  });

  it('uses a configurable peak threshold', () => {
    expect(DEFAULT_SILENCE_PEAK_THRESHOLD).toBeGreaterThan(0);
    expect(isPcmSilent({ peak: 0.009 }, 0.01)).toBe(true);
    expect(isPcmSilent({ peak: 0.01 }, 0.01)).toBe(false);
    expect(isPcmSilent({ peak: 0.05 })).toBe(false);
    expect(isPcmSilent({ peak: 0.02 }, 0.03)).toBe(true);
  });
});
