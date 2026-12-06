import {
  SongRecord,
  SyncMode,
  TOUR_TEMPO_PRESETS,
  TempoCategory,
  TempoPreset,
} from '../types/tempo';
import { clamp, findMinBy } from '../utils';

export interface TrackSyncTiming {
  readonly unitSec: number;
  readonly cycleSec: number;
  readonly backswingSec: number;
  readonly downswingSec: number;
  readonly playbackRate: number;
  readonly preset: TempoPreset;
  readonly subdivisionLabel: string;
}

interface SubdivisionCandidate {
  readonly unitSec: number;
  readonly label: string;
}

export function getPresetsForCategory(category: TempoCategory): readonly TempoPreset[] {
  return TOUR_TEMPO_PRESETS.filter((preset) => preset.category === category);
}

export function getPresetById(presetId: string): TempoPreset {
  return TOUR_TEMPO_PRESETS.find((preset) => preset.id === presetId) ?? TOUR_TEMPO_PRESETS[1];
}

export function findClosestPresetByBpm(category: TempoCategory, bpm: number): TempoPreset {
  const categoryPresets = getPresetsForCategory(category);
  return (
    findMinBy(categoryPresets, (preset) => Math.abs(preset.referenceBpm - bpm)) ??
    categoryPresets[0]
  );
}

function buildFullSwingCandidates(bpm: number, beatSec: number): readonly SubdivisionCandidate[] {
  const candidates: readonly SubdivisionCandidate[] = [
    ...(bpm >= 145 ? [{ unitSec: beatSec, label: '1/4 note' }] : []),
    ...(bpm >= 75 && bpm <= 165 ? [{ unitSec: beatSec * 0.5, label: '1/8 note' }] : []),
    ...(bpm <= 76 ? [{ unitSec: beatSec * 0.25, label: '1/16 note' }] : []),
  ];
  return candidates.length > 0 ? candidates : [{ unitSec: beatSec * 0.5, label: '1/8 note' }];
}

function buildShortGameCandidates(beatSec: number): readonly SubdivisionCandidate[] {
  return [
    { unitSec: beatSec, label: '1/4 note (3/4)' },
    { unitSec: beatSec * 0.5, label: '1/8 note' },
    { unitSec: beatSec / 3, label: 'Triplet' },
  ];
}

function scoreSubdivisionCandidate(
  candidate: SubdivisionCandidate,
  ratioUnits: number,
  targetCycleSec: number,
  minCycleSec: number,
  maxCycleSec: number
): number {
  const candidateCycle = candidate.unitSec * ratioUnits;
  const outOfRangePenalty =
    candidateCycle < minCycleSec || candidateCycle > maxCycleSec ? 2.0 : 0;
  return Math.abs(candidateCycle - targetCycleSec) + outOfRangePenalty;
}

function selectBestSubdivision(
  song: Pick<SongRecord, 'bpm' | 'category'>,
  preset: TempoPreset,
  beatSec: number
): SubdivisionCandidate {
  const isFullSwing = song.category === '3:1';
  const candidates = isFullSwing
    ? buildFullSwingCandidates(song.bpm, beatSec)
    : buildShortGameCandidates(beatSec);
  const ratioUnits = isFullSwing ? 4 : 3;
  const minCycleSec = isFullSwing ? 0.72 : 0.6;
  const maxCycleSec = isFullSwing ? 1.56 : 1.28;

  return (
    findMinBy(candidates, (candidate) =>
      scoreSubdivisionCandidate(candidate, ratioUnits, preset.cycleSec, minCycleSec, maxCycleSec)
    ) ?? candidates[0]
  );
}

export function computeTrackSyncTiming(
  song: Pick<SongRecord, 'bpm' | 'category' | 'presetId' | 'meterFeel'>,
  syncMode: SyncMode
): TrackSyncTiming {
  const preset = getPresetById(song.presetId);
  const ratioUnits = song.category === '3:1' ? 4 : 3;
  const backswingUnits = song.category === '3:1' ? 3 : 2;
  const beatSec = 60 / Math.max(40, song.bpm);
  const bestSubdivision = selectBestSubdivision(song, preset, beatSec);

  if (syncMode === 'lock-preset') {
    const rawRate = bestSubdivision.unitSec / preset.unitSec;
    const playbackRate = clamp(rawRate, 0.84, 1.18);
    const effectiveUnitSec = bestSubdivision.unitSec / playbackRate;
    return {
      unitSec: effectiveUnitSec,
      cycleSec: effectiveUnitSec * ratioUnits,
      backswingSec: effectiveUnitSec * backswingUnits,
      downswingSec: effectiveUnitSec,
      playbackRate,
      preset,
      subdivisionLabel: bestSubdivision.label,
    };
  }

  return {
    unitSec: bestSubdivision.unitSec,
    cycleSec: bestSubdivision.unitSec * ratioUnits,
    backswingSec: bestSubdivision.unitSec * backswingUnits,
    downswingSec: bestSubdivision.unitSec,
    playbackRate: 1.0,
    preset,
    subdivisionLabel: bestSubdivision.label,
  };
}
