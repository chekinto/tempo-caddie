import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { SongRecord } from '../types/tempo';
import {
  deleteSongById,
  loadAllSongs,
  loadSongAudioData,
  resetDatabaseConnection,
  saveSongWithAudio,
  updateSongRecord,
} from './song-db';

function makeSong(id: string, addedAt: number): SongRecord {
  return {
    id,
    title: `Song ${id}`,
    fileName: `${id}.wav`,
    fileSize: 1024,
    mimeType: 'audio/wav',
    addedAt,
    analysisVersion: 3,
    bpm: 120,
    meterFeel: 'duple',
    meterConfidence: 0.9,
    downbeatOffsetSec: 0,
    beatTimesSec: [0, 0.5, 1.0, 1.5],
    durationSec: 12,
    waveform: [0.3, 0.7, 0.5],
    autoCategory: '3:1',
    category: '3:1',
    presetId: '21/7',
    phaseNudgeSec: 0,
    syncReason: '120 BPM · 4/4 Duple feel',
  };
}

describe('song-db IndexedDB storage', () => {
  afterEach(async () => {
    const existing = await loadAllSongs();
    for (const song of existing) {
      await deleteSongById(song.id);
    }
    await resetDatabaseConnection();
  });

  it('saves, sorts newest-first, updates, loads audio blobs, and deletes songs', async () => {
    const olderSong = makeSong('older', 1000);
    const newerSong = makeSong('newer', 2000);
    const audioData = new Uint8Array([1, 2, 3, 4]).buffer;

    await saveSongWithAudio(olderSong, audioData);
    await saveSongWithAudio(newerSong, audioData);

    const loaded = await loadAllSongs();
    expect(loaded.map((song) => song.id)).toEqual(['newer', 'older']);

    const updated = { ...olderSong, category: '2:1' as const, presetId: '18/9' };
    await updateSongRecord(updated);
    const reloaded = await loadAllSongs();
    expect(reloaded.find((song) => song.id === 'older')?.category).toBe('2:1');

    const storedBytes = await loadSongAudioData('older');
    expect(storedBytes?.byteLength).toBe(4);

    await deleteSongById('older');
    expect(await loadSongAudioData('older')).toBeNull();
    expect((await loadAllSongs()).map((song) => song.id)).toEqual(['newer']);
  });

  it('rejects attempts to save invalid song records', async () => {
    const invalidSong = { ...makeSong('bad', 1000), bpm: -5 };
    await expect(saveSongWithAudio(invalidSong, new ArrayBuffer(4))).rejects.toThrow(
      'Cannot save invalid song record'
    );
  });
});
