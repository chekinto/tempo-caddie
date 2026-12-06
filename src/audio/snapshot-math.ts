import { SongRecord, SwingPhase } from '../types/tempo';
import { clamp, findNearestIndex } from '../utils';

export interface ScheduledSwing {
  readonly takeawayTime: number;
  readonly topTime: number;
  readonly impactTime: number;
  readonly intervalStart: number;
  readonly intervalEnd: number;
}

export interface BarBeatPosition {
  readonly currentBar: number;
  readonly currentBeatInBar: number;
  readonly beatProgress: number;
}

export interface SwingPhaseSnapshot {
  readonly phase: SwingPhase;
  readonly swingProgress: number;
  readonly cadenceProgress: number;
  readonly activeCue: 0 | 1 | 2 | 3;
  readonly nextSwingInSec: number;
}

export function findBarSlotIndex(
  beatTimesSec: readonly number[],
  downbeatOffsetSec: number,
  beatsPerBar: number
): number {
  if (beatTimesSec.length === 0 || beatsPerBar <= 0) {
    return 0;
  }
  const nearestIndex = findNearestIndex(beatTimesSec, downbeatOffsetSec, beatsPerBar * 3);
  return nearestIndex >= 0 ? nearestIndex % beatsPerBar : 0;
}

export function computeBarBeatPosition(options: {
  readonly isPreviewBreakPlaying: boolean;
  readonly previewElapsedSec: number;
  readonly activeSong: SongRecord | null;
  readonly currentTimeSec: number;
  readonly anchorSongSec: number;
  readonly beatSongSec: number;
  readonly beatsPerBar: number;
}): BarBeatPosition {
  const safeBeatsPerBar = Math.max(1, options.beatsPerBar);
  const safeBeatSec = Math.max(0.05, options.beatSongSec);

  if (options.isPreviewBreakPlaying) {
    return computeUniformBarBeat(Math.max(0, options.previewElapsedSec), safeBeatSec, safeBeatsPerBar);
  }

  if (!options.activeSong) {
    return { currentBar: 1, currentBeatInBar: 1, beatProgress: 0 };
  }

  const trackedBeats = options.activeSong.beatTimesSec;
  if (trackedBeats && trackedBeats.length >= 2) {
    return computeTrackedBarBeat(
      trackedBeats,
      options.activeSong.downbeatOffsetSec,
      options.activeSong.phaseNudgeSec,
      options.currentTimeSec,
      safeBeatSec,
      safeBeatsPerBar
    );
  }

  const relativeSec = options.currentTimeSec - options.anchorSongSec;
  if (relativeSec < 0) {
    return { currentBar: 1, currentBeatInBar: 1, beatProgress: 0 };
  }
  return computeUniformBarBeat(relativeSec, safeBeatSec, safeBeatsPerBar);
}

function computeUniformBarBeat(
  elapsedSec: number,
  beatSec: number,
  beatsPerBar: number
): BarBeatPosition {
  const totalBeats = elapsedSec / beatSec;
  const beatFloor = Math.floor(totalBeats);
  return {
    currentBar: Math.floor(beatFloor / beatsPerBar) + 1,
    currentBeatInBar: (beatFloor % beatsPerBar) + 1,
    beatProgress: totalBeats - beatFloor,
  };
}

function findLastBeatAtOrBefore(
  trackedBeats: readonly number[],
  phaseNudgeSec: number,
  currentTimeSec: number
): number {
  let lowIndex = 0;
  let highIndex = trackedBeats.length - 1;
  while (lowIndex < highIndex) {
    const midIndex = (lowIndex + highIndex + 1) >> 1;
    if (trackedBeats[midIndex] + phaseNudgeSec <= currentTimeSec) {
      lowIndex = midIndex;
    } else {
      highIndex = midIndex - 1;
    }
  }
  return lowIndex;
}

function computeTrackedBarBeat(
  trackedBeats: readonly number[],
  downbeatOffsetSec: number,
  phaseNudgeSec: number,
  currentTimeSec: number,
  fallbackBeatSec: number,
  beatsPerBar: number
): BarBeatPosition {
  if (currentTimeSec < trackedBeats[0] + phaseNudgeSec) {
    return { currentBar: 1, currentBeatInBar: 1, beatProgress: 0 };
  }

  const barSlot = findBarSlotIndex(trackedBeats, downbeatOffsetSec, beatsPerBar);
  const activeBeatIndex = findLastBeatAtOrBefore(trackedBeats, phaseNudgeSec, currentTimeSec);
  const relativeBeat = activeBeatIndex - barSlot;
  const currentBar = relativeBeat < 0 ? 1 : Math.floor(relativeBeat / beatsPerBar) + 1;
  const currentBeatInBar =
    (((relativeBeat % beatsPerBar) + beatsPerBar) % beatsPerBar) + 1;

  const beatDurationSec =
    activeBeatIndex + 1 < trackedBeats.length
      ? trackedBeats[activeBeatIndex + 1] - trackedBeats[activeBeatIndex]
      : fallbackBeatSec;
  const beatProgress = clamp(
    (currentTimeSec - (trackedBeats[activeBeatIndex] + phaseNudgeSec)) /
      Math.max(0.05, beatDurationSec),
    0,
    1
  );

  return { currentBar, currentBeatInBar, beatProgress };
}

export function findActiveSwing(
  recentSwings: readonly ScheduledSwing[],
  nowCtxTime: number
): ScheduledSwing | undefined {
  return [...recentSwings]
    .reverse()
    .find(
      (swing) => nowCtxTime >= swing.intervalStart - 0.02 && nowCtxTime <= swing.intervalEnd + 0.05
    );
}

export function computeSwingPhaseSnapshot(
  swing: ScheduledSwing,
  nowCtxTime: number
): SwingPhaseSnapshot {
  const { takeawayTime, topTime, impactTime, intervalStart, intervalEnd } = swing;
  const totalSwingSec = Math.max(0.05, impactTime - takeawayTime);
  const cadenceProgress = clamp(
    (nowCtxTime - intervalStart) / Math.max(0.1, intervalEnd - intervalStart),
    0,
    1
  );

  const activeCue = detectActiveCue(swing, nowCtxTime);
  const { phase, swingProgress } = resolveSwingPhase(swing, nowCtxTime, totalSwingSec);

  return {
    phase,
    swingProgress: clamp(swingProgress, 0, 1),
    cadenceProgress,
    activeCue,
    nextSwingInSec: Math.max(0, intervalEnd - nowCtxTime),
  };
}

function detectActiveCue(swing: ScheduledSwing, nowCtxTime: number): 0 | 1 | 2 | 3 {
  if (Math.abs(nowCtxTime - swing.takeawayTime) < 0.14 && nowCtxTime >= swing.takeawayTime - 0.01) {
    return 1;
  }
  if (Math.abs(nowCtxTime - swing.topTime) < 0.14 && nowCtxTime >= swing.topTime - 0.01) {
    return 2;
  }
  if (Math.abs(nowCtxTime - swing.impactTime) < 0.16 && nowCtxTime >= swing.impactTime - 0.01) {
    return 3;
  }
  return 0;
}

function resolveSwingPhase(
  swing: ScheduledSwing,
  nowCtxTime: number,
  totalSwingSec: number
): { readonly phase: SwingPhase; readonly swingProgress: number } {
  if (nowCtxTime >= swing.takeawayTime && nowCtxTime < swing.topTime) {
    return {
      phase: nowCtxTime - swing.takeawayTime < 0.09 ? 'takeaway' : 'backswing',
      swingProgress: (nowCtxTime - swing.takeawayTime) / totalSwingSec,
    };
  }
  if (nowCtxTime >= swing.topTime && nowCtxTime < swing.impactTime) {
    return {
      phase: nowCtxTime - swing.topTime < 0.07 ? 'top' : 'downswing',
      swingProgress: (nowCtxTime - swing.takeawayTime) / totalSwingSec,
    };
  }
  if (nowCtxTime >= swing.impactTime && nowCtxTime < swing.impactTime + 0.22) {
    return { phase: 'impact', swingProgress: 1 };
  }
  return { phase: 'idle', swingProgress: 0 };
}
