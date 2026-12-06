import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deleteSongById,
  loadAllSongs,
  resetDatabaseConnection,
} from '../storage/song-db';
import { createSyntheticBeatBuffer } from '../test/audio-mocks';
import { useTempoLibrary } from './use-tempo-library';

function makeAudioFile(name: string, byteLength = 64, type = 'audio/wav'): File {
  const bytes = new Uint8Array(byteLength);
  const file = new File([bytes], name, { type });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => bytes.buffer.slice(0),
  });
  return file;
}

describe('useTempoLibrary', () => {
  afterEach(async () => {
    const existing = await loadAllSongs();
    for (const song of existing) {
      await deleteSongById(song.id);
    }
    await resetDatabaseConnection();
  });

  it('adds valid audio files, toggles category, nudges phase, adjusts BPM, and deletes songs', async () => {
    const decodeAudio = vi.fn(async () =>
      createSyntheticBeatBuffer({ bpm: 120, durationSec: 12, beatsPerBar: 4 })
    );
    const onActiveSongUpdated = vi.fn();
    const onActiveSongDeleted = vi.fn();

    const { result } = renderHook(() =>
      useTempoLibrary({
        decodeAudio,
        getCurrentSongPosition: () => 2.0,
        onActiveSongUpdated,
        onActiveSongDeleted,
      })
    );

    await waitFor(() => expect(result.current.isDbLoaded).toBe(true));

    await act(async () => {
      await result.current.addFiles([makeAudioFile('01 - Fairway_Drive.wav')]);
    });

    expect(result.current.songs).toHaveLength(1);
    const addedSong = result.current.songs[0];
    expect(addedSong.title).toBe('Fairway Drive');
    expect(result.current.activeSongId).toBe(addedSong.id);

    act(() => {
      result.current.toggleSongCategory(addedSong.id);
    });
    expect(result.current.songs[0].category).toBe('2:1');
    expect(onActiveSongUpdated).toHaveBeenCalled();

    act(() => {
      result.current.nudgeSongPhase(addedSong.id, 0.025);
    });
    expect(result.current.songs[0].phaseNudgeSec).toBe(0.025);

    act(() => {
      result.current.resetSongPhase(addedSong.id);
    });
    expect(result.current.songs[0].phaseNudgeSec).toBe(0);

    await act(async () => {
      await result.current.adjustSongBpm(addedSong.id, 124.5);
    });
    expect(result.current.songs[0].bpm).toBe(124.5);

    act(() => {
      result.current.deleteSong(addedSong.id);
    });
    expect(result.current.songs).toHaveLength(0);
    expect(onActiveSongDeleted).toHaveBeenCalledTimes(1);
  });

  it('reports validation errors for unsupported files without crashing', async () => {
    const decodeAudio = vi.fn();
    const { result } = renderHook(() =>
      useTempoLibrary({
        decodeAudio,
        getCurrentSongPosition: () => 0,
        onActiveSongUpdated: vi.fn(),
        onActiveSongDeleted: vi.fn(),
      })
    );

    await waitFor(() => expect(result.current.isDbLoaded).toBe(true));

    await act(async () => {
      await result.current.addFiles([makeAudioFile('notes.txt', 16, 'text/plain')]);
    });

    expect(decodeAudio).not.toHaveBeenCalled();
    expect(result.current.analysisTasks[0]?.status).toBe('error');
  });
});
