import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  WAV_SAMPLE_RATE,
  encodeWavPcm16,
  fileExtensionForMime,
  pickRecorderMimeType,
  shouldTranscodeForGemini,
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

describe('Gemini audio path', () => {
  it('only transcodes the audio/mp4 gap; WebM and OGG are accepted natively', () => {
    expect(shouldTranscodeForGemini('audio/mp4')).toBe(true);
    expect(shouldTranscodeForGemini('audio/webm;codecs=opus')).toBe(false);
    expect(shouldTranscodeForGemini('audio/ogg;codecs=opus')).toBe(false);
  });

  it('writes a mono 16 kHz PCM WAV header', () => {
    const wav = new Uint8Array(encodeWavPcm16(new Float32Array([0, 0.5, -0.5])));
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...wav.subarray(8, 12))).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(WAV_SAMPLE_RATE);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(6);
  });
});
