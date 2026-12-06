import { getPresetById } from '../audio/tempo-timing';
import { MeterFeel, SongRecord, TempoCategory } from '../types/tempo';
import { clamp, parseSongTitle } from '../utils';

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidCategory(value: unknown): value is TempoCategory {
  return value === '3:1' || value === '2:1';
}

function isValidMeterFeel(value: unknown): value is MeterFeel {
  return value === 'duple' || value === 'triple';
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeNumberList(
  value: unknown,
  minAllowed: number,
  maxAllowed?: number
): readonly number[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const finiteItems = value.filter(
    (entry): entry is number =>
      typeof entry === 'number' &&
      Number.isFinite(entry) &&
      entry >= minAllowed &&
      (maxAllowed === undefined || entry <= maxAllowed)
  );
  return finiteItems;
}

export function validateSongRecord(raw: unknown): SongRecord | null {
  if (!isRecordObject(raw)) {
    return null;
  }
  if (
    typeof raw.id !== 'string' ||
    raw.id.trim().length === 0 ||
    typeof raw.fileName !== 'string' ||
    !isFinitePositive(raw.bpm) ||
    !isFinitePositive(raw.durationSec) ||
    !isValidCategory(raw.category) ||
    !isValidMeterFeel(raw.meterFeel)
  ) {
    return null;
  }

  const waveform = sanitizeNumberList(raw.waveform, 0, 1);
  if (!waveform || waveform.length === 0) {
    return null;
  }

  const autoCategory = isValidCategory(raw.autoCategory) ? raw.autoCategory : raw.category;
  const presetId = typeof raw.presetId === 'string' ? getPresetById(raw.presetId).id : '21/7';
  const beatTimesSec = sanitizeNumberList(raw.beatTimesSec, 0);

  return {
    id: raw.id.trim(),
    title:
      typeof raw.title === 'string' && raw.title.trim().length > 0
        ? parseSongTitle(raw.title)
        : parseSongTitle(raw.fileName),
    fileName: raw.fileName,
    fileSize: isFiniteNumber(raw.fileSize) ? Math.max(0, raw.fileSize) : 0,
    mimeType: typeof raw.mimeType === 'string' && raw.mimeType ? raw.mimeType : 'audio/mpeg',
    addedAt: isFiniteNumber(raw.addedAt) ? raw.addedAt : Date.now(),
    analysisVersion: isFiniteNumber(raw.analysisVersion) ? raw.analysisVersion : undefined,
    bpm: clamp(raw.bpm, 40, 220),
    meterFeel: raw.meterFeel,
    meterConfidence: isFiniteNumber(raw.meterConfidence)
      ? clamp(raw.meterConfidence, 0, 1)
      : 0.5,
    downbeatOffsetSec: isFiniteNumber(raw.downbeatOffsetSec)
      ? Math.max(0, raw.downbeatOffsetSec)
      : 0,
    beatTimesSec: beatTimesSec && beatTimesSec.length > 0 ? beatTimesSec : undefined,
    durationSec: raw.durationSec,
    waveform,
    autoCategory,
    category: raw.category,
    presetId,
    phaseNudgeSec: isFiniteNumber(raw.phaseNudgeSec) ? clamp(raw.phaseNudgeSec, -10, 10) : 0,
    syncReason: typeof raw.syncReason === 'string' ? raw.syncReason : '',
  };
}
