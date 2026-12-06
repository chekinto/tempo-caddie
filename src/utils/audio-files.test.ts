import { describe, expect, it } from 'vitest';
import {
  MAX_AUDIO_FILE_BYTES,
  isSupportedAudioFile,
  parseSongTitle,
  validateAudioFile,
} from './audio-files';

describe('audio file utilities', () => {
  it('recognizes supported audio MIME types and extensions', () => {
    expect(isSupportedAudioFile({ name: 'swing.mp3', type: 'audio/mpeg' })).toBe(true);
    expect(isSupportedAudioFile({ name: 'track.FLAC', type: '' })).toBe(true);
    expect(isSupportedAudioFile({ name: 'notes.txt', type: 'text/plain' })).toBe(false);
  });

  it('validates file type, emptiness, and maximum size', () => {
    expect(validateAudioFile({ name: 'track.wav', type: 'audio/wav', size: 1024 })).toEqual({
      isValid: true,
    });
    expect(validateAudioFile({ name: 'bad.pdf', type: 'application/pdf', size: 500 })).toEqual({
      isValid: false,
      errorMessage: 'Unsupported audio file type',
    });
    expect(validateAudioFile({ name: 'empty.wav', type: 'audio/wav', size: 0 })).toEqual({
      isValid: false,
      errorMessage: 'Audio file is empty',
    });
    expect(
      validateAudioFile({
        name: 'huge.wav',
        type: 'audio/wav',
        size: MAX_AUDIO_FILE_BYTES + 1,
      })
    ).toEqual({
      isValid: false,
      errorMessage: 'Audio file exceeds 100 MB limit',
    });
  });

  it('parses clean song titles and strips control characters and track prefixes', () => {
    expect(parseSongTitle('01 - Smooth_Fairway_Groove.mp3')).toBe('Smooth Fairway Groove');
    expect(parseSongTitle('12. Morning_Chip.wav')).toBe('Morning Chip');
    expect(parseSongTitle('bad\u0000name\u0007.m4a')).toBe('badname');
    expect(parseSongTitle('   ')).toBe('Untitled Track');
  });
});
