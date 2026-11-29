import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileExtensionForMime, pickRecorderMimeType } from './audio';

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
  });
});
