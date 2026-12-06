export type TempoCategory = '3:1' | '2:1';

export type MeterFeel = 'duple' | 'triple';

export type SyncMode = 'follow-song' | 'lock-preset';

export type CadenceInterval = 'continuous' | '1-bar' | '2-bars' | '4-bars';

export type SwingPhase = 'idle' | 'takeaway' | 'backswing' | 'top' | 'downswing' | 'impact';

export type ToneSound = 'tour-tempo' | 'single-beep';

export type BreakStyle = 'off' | 'boom-bap' | 'clean-pocket' | 'lofi-brush';

export type DeckMode = 'song-sync' | 'standard-tempo';

export type CategoryFilter = 'all' | TempoCategory;

export type AppView = 'playlists' | 'guide';

export interface TempoPreset {
  readonly id: string;
  readonly label: string;
  readonly category: TempoCategory;
  readonly backswingFrames: number;
  readonly downswingFrames: number;
  readonly backswingSec: number;
  readonly downswingSec: number;
  readonly cycleSec: number;
  readonly unitSec: number;
  readonly referenceBpm: number;
  readonly feelNote: string;
}

export interface SongAnalysis {
  readonly bpm: number;
  readonly meterFeel: MeterFeel;
  readonly meterConfidence: number;
  readonly downbeatOffsetSec: number;
  readonly beatTimesSec: readonly number[];
  readonly unitSec: number;
  readonly cycleSec: number;
  readonly recommendedCategory: TempoCategory;
  readonly recommendedPresetId: string;
  readonly syncReason: string;
  readonly waveform: readonly number[];
  readonly durationSec: number;
}

export interface SongRecord {
  readonly id: string;
  readonly title: string;
  readonly fileName: string;
  readonly fileSize: number;
  readonly mimeType: string;
  readonly addedAt: number;
  readonly analysisVersion?: number;
  readonly bpm: number;
  readonly meterFeel: MeterFeel;
  readonly meterConfidence: number;
  readonly downbeatOffsetSec: number;
  readonly beatTimesSec?: readonly number[];
  readonly durationSec: number;
  readonly waveform: readonly number[];
  readonly autoCategory: TempoCategory;
  readonly category: TempoCategory;
  readonly presetId: string;
  readonly phaseNudgeSec: number;
  readonly syncReason: string;
}

export interface AnalysisTask {
  readonly id: string;
  readonly fileName: string;
  readonly status: 'analyzing' | 'error';
  readonly errorMessage?: string;
}

export interface LiveTempoSnapshot {
  readonly isPlaying: boolean;
  readonly isPreviewMode: boolean;
  readonly currentTimeSec: number;
  readonly durationSec: number;
  readonly phase: SwingPhase;
  readonly swingProgress: number;
  readonly cadenceProgress: number;
  readonly activeCue: 0 | 1 | 2 | 3;
  readonly nextSwingInSec: number;
  readonly effectiveCycleSec: number;
  readonly effectivePlaybackRate: number;
  readonly subdivisionLabel: string;
  readonly currentBar: number;
  readonly currentBeatInBar: number;
  readonly beatsPerBar: number;
  readonly beatProgress: number;
}

export const INITIAL_TEMPO_SNAPSHOT: LiveTempoSnapshot = {
  isPlaying: false,
  isPreviewMode: false,
  currentTimeSec: 0,
  durationSec: 0,
  phase: 'idle',
  swingProgress: 0,
  cadenceProgress: 0,
  activeCue: 0,
  nextSwingInSec: 0,
  effectiveCycleSec: 28 / 30,
  effectivePlaybackRate: 1,
  subdivisionLabel: '21 / 7',
  currentBar: 1,
  currentBeatInBar: 1,
  beatsPerBar: 4,
  beatProgress: 0,
};

export const TOUR_TEMPO_PRESETS: readonly TempoPreset[] = [
  {
    id: '18/6',
    label: '18 / 6',
    category: '3:1',
    backswingFrames: 18,
    downswingFrames: 6,
    backswingSec: 18 / 30,
    downswingSec: 6 / 30,
    cycleSec: 24 / 30,
    unitSec: 6 / 30,
    referenceBpm: 150,
    feelNote: 'Tour fast · Tiger / Rory pace',
  },
  {
    id: '21/7',
    label: '21 / 7',
    category: '3:1',
    backswingFrames: 21,
    downswingFrames: 7,
    backswingSec: 21 / 30,
    downswingSec: 7 / 30,
    cycleSec: 28 / 30,
    unitSec: 7 / 30,
    referenceBpm: 128.6,
    feelNote: 'Tour standard · Most common',
  },
  {
    id: '24/8',
    label: '24 / 8',
    category: '3:1',
    backswingFrames: 24,
    downswingFrames: 8,
    backswingSec: 24 / 30,
    downswingSec: 8 / 30,
    cycleSec: 32 / 30,
    unitSec: 8 / 30,
    referenceBpm: 112.5,
    feelNote: 'Smooth athletic · Mid-tempo',
  },
  {
    id: '27/9',
    label: '27 / 9',
    category: '3:1',
    backswingFrames: 27,
    downswingFrames: 9,
    backswingSec: 27 / 30,
    downswingSec: 9 / 30,
    cycleSec: 36 / 30,
    unitSec: 9 / 30,
    referenceBpm: 100,
    feelNote: 'Deliberate · Ernie Els / Couples',
  },
  {
    id: '30/10',
    label: '30 / 10',
    category: '3:1',
    backswingFrames: 30,
    downswingFrames: 10,
    backswingSec: 30 / 30,
    downswingSec: 10 / 30,
    cycleSec: 40 / 30,
    unitSec: 10 / 30,
    referenceBpm: 90,
    feelNote: 'Ultra-unhurried · Long iron / driver',
  },
  {
    id: '14/7',
    label: '14 / 7',
    category: '2:1',
    backswingFrames: 14,
    downswingFrames: 7,
    backswingSec: 14 / 30,
    downswingSec: 7 / 30,
    cycleSec: 21 / 30,
    unitSec: 7 / 30,
    referenceBpm: 128.6,
    feelNote: 'Crisp chip & pitch',
  },
  {
    id: '16/8',
    label: '16 / 8',
    category: '2:1',
    backswingFrames: 16,
    downswingFrames: 8,
    backswingSec: 16 / 30,
    downswingSec: 8 / 30,
    cycleSec: 24 / 30,
    unitSec: 8 / 30,
    referenceBpm: 112.5,
    feelNote: 'Standard wedge & bunker',
  },
  {
    id: '18/9',
    label: '18 / 9',
    category: '2:1',
    backswingFrames: 18,
    downswingFrames: 9,
    backswingSec: 18 / 30,
    downswingSec: 9 / 30,
    cycleSec: 27 / 30,
    unitSec: 9 / 30,
    referenceBpm: 100,
    feelNote: 'Balanced pitch & lag putt',
  },
  {
    id: '20/10',
    label: '20 / 10',
    category: '2:1',
    backswingFrames: 20,
    downswingFrames: 10,
    backswingSec: 20 / 30,
    downswingSec: 10 / 30,
    cycleSec: 30 / 30,
    unitSec: 10 / 30,
    referenceBpm: 90,
    feelNote: 'Smooth putting pendulum',
  },
  {
    id: '22/11',
    label: '22 / 11',
    category: '2:1',
    backswingFrames: 22,
    downswingFrames: 11,
    backswingSec: 22 / 30,
    downswingSec: 11 / 30,
    cycleSec: 33 / 30,
    unitSec: 11 / 30,
    referenceBpm: 81.8,
    feelNote: 'Slow green · Soft lob & putt',
  },
];
