import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TempoSyncEngine } from '../audio/tempo-player';
import { createMockAudioBuffer, createMockAudioContext } from '../test/audio-mocks';
import { SongRecord } from '../types/tempo';
import { useTempoPlayback } from './use-tempo-playback';

const SAMPLE_SONG: SongRecord = {
  id: 'song-1',
  title: 'Back Nine Bounce',
  fileName: 'back-nine.wav',
  fileSize: 2048,
  mimeType: 'audio/wav',
  addedAt: 1000,
  bpm: 120,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0,
  beatTimesSec: [0, 0.5, 1.0, 1.5, 2.0, 2.5],
  durationSec: 20,
  waveform: [0.5, 0.7],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '21/7',
  phaseNudgeSec: 0,
  syncReason: '120 BPM',
};

describe('useTempoPlayback', () => {
  let originalAudioContext: typeof window.AudioContext;

  beforeEach(() => {
    const mockContext = createMockAudioContext(0);
    originalAudioContext = window.AudioContext;
    window.AudioContext = vi.fn(function MockAudioContextConstructor() {
      return mockContext;
    }) as unknown as typeof AudioContext;
  });

  afterEach(() => {
    window.AudioContext = originalAudioContext;
  });

  it('toggles preview playback, switches categories/presets, and updates mix settings', async () => {
    const engine = new TempoSyncEngine();
    const { result } = renderHook(() =>
      useTempoPlayback(engine, {
        activeSong: null,
        activeSongId: null,
        queueSongs: [],
        songs: [],
        setActiveSongId: vi.fn(),
        getOrDecodeTrackBuffer: vi.fn(async () => null),
      })
    );

    await act(async () => {
      await result.current.togglePlay();
    });
    expect(result.current.snapshot.isPlaying).toBe(true);
    expect(result.current.snapshot.isPreviewMode).toBe(true);

    act(() => {
      result.current.changePreviewCategory('2:1');
    });
    expect(result.current.previewCategory).toBe('2:1');
    expect(result.current.previewPresetId).toBe('18/9');

    act(() => {
      result.current.toggleMuteTones();
    });
    expect(result.current.tonesMuted).toBe(true);

    act(() => {
      result.current.changeToneVolume(0.5);
    });
    expect(result.current.tonesMuted).toBe(false);
    expect(result.current.toneVolume).toBe(0.5);

    await act(async () => {
      await result.current.togglePlay();
    });
    expect(result.current.snapshot.isPlaying).toBe(false);
  });

  it('plays and pauses a synced song when selected', async () => {
    const engine = new TempoSyncEngine();
    const setActiveSongId = vi.fn();
    const getOrDecodeTrackBuffer = vi.fn(async () =>
      createMockAudioBuffer({ durationSec: 20, sampleRate: 44100 })
    );

    const { result } = renderHook(() =>
      useTempoPlayback(engine, {
        activeSong: SAMPLE_SONG,
        activeSongId: SAMPLE_SONG.id,
        queueSongs: [SAMPLE_SONG],
        songs: [SAMPLE_SONG],
        setActiveSongId,
        getOrDecodeTrackBuffer,
      })
    );

    await act(async () => {
      await result.current.selectAndPlaySong(SAMPLE_SONG.id);
    });
    expect(result.current.snapshot.isPlaying).toBe(true);
    expect(result.current.snapshot.isPreviewMode).toBe(false);

    await act(async () => {
      await result.current.selectAndPlaySong(SAMPLE_SONG.id);
    });
    expect(result.current.snapshot.isPlaying).toBe(false);
  });
});
