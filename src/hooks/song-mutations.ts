import { findClosestPresetByBpm } from '../audio/tempo-timing';
import { SongAnalysis, SongRecord, TempoCategory } from '../types/tempo';
import { clamp, findNearestIndex, parseSongTitle, roundToDecimals } from '../utils';

export function buildSongRecord(options: {
  readonly id: string;
  readonly file: Pick<File, 'name' | 'size' | 'type'>;
  readonly analysis: SongAnalysis;
  readonly addedAt: number;
}): SongRecord {
  const { id, file, analysis, addedAt } = options;
  return {
    id,
    title: parseSongTitle(file.name),
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || 'audio/mpeg',
    addedAt,
    analysisVersion: 3,
    bpm: analysis.bpm,
    meterFeel: analysis.meterFeel,
    meterConfidence: analysis.meterConfidence,
    downbeatOffsetSec: analysis.downbeatOffsetSec,
    beatTimesSec: analysis.beatTimesSec,
    durationSec: analysis.durationSec,
    waveform: analysis.waveform,
    autoCategory: analysis.recommendedCategory,
    category: analysis.recommendedCategory,
    presetId: analysis.recommendedPresetId,
    phaseNudgeSec: 0,
    syncReason: analysis.syncReason,
  };
}

export function applyAnalysisUpgrade(oldSong: SongRecord, analysis: SongAnalysis): SongRecord {
  const keptManualCategory = oldSong.category !== oldSong.autoCategory;
  return {
    ...oldSong,
    analysisVersion: 3,
    bpm: analysis.bpm,
    meterFeel: analysis.meterFeel,
    meterConfidence: analysis.meterConfidence,
    downbeatOffsetSec: analysis.downbeatOffsetSec,
    beatTimesSec: analysis.beatTimesSec,
    phaseNudgeSec: 0,
    waveform: analysis.waveform,
    autoCategory: analysis.recommendedCategory,
    category: keptManualCategory ? oldSong.category : analysis.recommendedCategory,
    presetId: keptManualCategory ? oldSong.presetId : analysis.recommendedPresetId,
    syncReason: analysis.syncReason,
  };
}

export function toggleSongCategoryRecord(song: SongRecord): SongRecord {
  const nextCategory: TempoCategory = song.category === '3:1' ? '2:1' : '3:1';
  const bestPreset = findClosestPresetByBpm(nextCategory, song.bpm);
  return {
    ...song,
    category: nextCategory,
    presetId: bestPreset.id,
  };
}

export function nudgeSongPhaseRecord(song: SongRecord, deltaSec: number): SongRecord {
  const nextNudge = roundToDecimals(clamp(song.phaseNudgeSec + deltaSec, -10, 10), 3);
  return { ...song, phaseNudgeSec: nextNudge };
}

export function alignSongBarOneRecord(song: SongRecord, currentPosSec: number): SongRecord {
  const beatsPerBar = song.meterFeel === 'triple' ? 3 : 4;
  if (song.beatTimesSec && song.beatTimesSec.length >= 2) {
    const nearestIndex = findNearestIndex(song.beatTimesSec, currentPosSec);
    const nextSlot = nearestIndex % beatsPerBar;
    const newDownbeat = roundToDecimals(song.beatTimesSec[nextSlot], 3);
    const deltaSec = currentPosSec - song.beatTimesSec[nearestIndex];
    const nextNudge = Math.abs(deltaSec) <= 0.045 ? 0 : roundToDecimals(deltaSec, 3);
    return {
      ...song,
      downbeatOffsetSec: newDownbeat,
      phaseNudgeSec: nextNudge,
    };
  }

  const beatSec = 60 / Math.max(40, song.bpm);
  const barSec = beatSec * beatsPerBar;
  return {
    ...song,
    downbeatOffsetSec: roundToDecimals(currentPosSec % barSec, 3),
    phaseNudgeSec: 0,
  };
}

export function shiftSongOneBeatRecord(song: SongRecord): SongRecord {
  const beatsPerBar = song.meterFeel === 'triple' ? 3 : 4;
  if (song.beatTimesSec && song.beatTimesSec.length >= beatsPerBar) {
    const currentIndex = findNearestIndex(
      song.beatTimesSec,
      song.downbeatOffsetSec,
      beatsPerBar * 3
    );
    const nextSlot = ((currentIndex % beatsPerBar) + 1) % beatsPerBar;
    return {
      ...song,
      downbeatOffsetSec: roundToDecimals(song.beatTimesSec[nextSlot], 3),
    };
  }
  const beatSec = 60 / Math.max(40, song.bpm);
  return nudgeSongPhaseRecord(song, beatSec);
}
