import { BreakStyle } from '../types/tempo';

export type ActiveBreakStyle = Exclude<BreakStyle, 'off'>;

export interface DrumHitSpec {
  readonly instrument: 'kick' | 'snare' | 'hat';
  readonly velocity: number;
  readonly isOpenHat?: boolean;
}

export interface StepContext {
  readonly stepInBar: number;
  readonly style: ActiveBreakStyle;
  readonly isCueBar: boolean;
  readonly isPreCueBar: boolean;
}

export function getFourFourStepHits(context: StepContext): readonly DrumHitSpec[] {
  const { stepInBar, style, isCueBar, isPreCueBar } = context;
  switch (stepInBar) {
    case 0:
      return [
        { instrument: 'kick', velocity: isCueBar ? 1.0 : 0.92 },
        { instrument: 'hat', velocity: 0.72, isOpenHat: false },
        ...(isCueBar ? [{ instrument: 'hat' as const, velocity: 0.34, isOpenHat: true }] : []),
      ];
    case 2:
      return [{ instrument: 'hat', velocity: 0.45, isOpenHat: false }];
    case 3:
      return style === 'boom-bap' ? [{ instrument: 'kick', velocity: 0.36 }] : [];
    case 4:
      return [
        { instrument: 'snare', velocity: 0.88 },
        { instrument: 'hat', velocity: 0.65, isOpenHat: false },
      ];
    case 6:
      return [
        { instrument: 'hat', velocity: 0.68, isOpenHat: style === 'boom-bap' },
        ...(style === 'clean-pocket' ? [{ instrument: 'kick' as const, velocity: 0.32 }] : []),
      ];
    case 7:
      return style === 'boom-bap' || style === 'lofi-brush'
        ? [{ instrument: 'snare', velocity: 0.22 }]
        : [];
    case 8:
      return [
        { instrument: 'kick', velocity: 0.95 },
        { instrument: 'hat', velocity: 0.72, isOpenHat: false },
      ];
    case 10:
      return [
        { instrument: 'hat', velocity: 0.52, isOpenHat: false },
        ...(style !== 'lofi-brush' ? [{ instrument: 'kick' as const, velocity: 0.5 }] : []),
      ];
    case 12:
      return [
        { instrument: 'snare', velocity: 0.9 },
        { instrument: 'hat', velocity: 0.68, isOpenHat: false },
      ];
    case 14:
      return [
        { instrument: 'hat', velocity: isPreCueBar ? 0.62 : 0.48, isOpenHat: isPreCueBar },
      ];
    case 15:
      return isPreCueBar && style === 'boom-bap'
        ? [{ instrument: 'snare', velocity: 0.3 }]
        : [];
    default:
      return [];
  }
}

export function getSixEightStepHits(context: StepContext): readonly DrumHitSpec[] {
  const { stepInBar, style, isCueBar, isPreCueBar } = context;
  switch (stepInBar) {
    case 0:
      return [
        { instrument: 'kick', velocity: isCueBar ? 0.96 : 0.88 },
        { instrument: 'hat', velocity: 0.68, isOpenHat: false },
        ...(isCueBar ? [{ instrument: 'hat' as const, velocity: 0.3, isOpenHat: true }] : []),
      ];
    case 2:
      return [{ instrument: 'hat', velocity: 0.44, isOpenHat: false }];
    case 4:
      return [{ instrument: 'hat', velocity: 0.62, isOpenHat: false }];
    case 6:
      return [
        { instrument: 'snare', velocity: 0.86 },
        { instrument: 'hat', velocity: 0.66, isOpenHat: false },
      ];
    case 8:
      return [
        { instrument: 'hat', velocity: 0.45, isOpenHat: false },
        ...(style === 'boom-bap' ? [{ instrument: 'kick' as const, velocity: 0.35 }] : []),
      ];
    case 10:
      return [
        { instrument: 'hat', velocity: isPreCueBar ? 0.58 : 0.46, isOpenHat: isPreCueBar },
        { instrument: 'kick', velocity: 0.52 },
      ];
    default:
      return [];
  }
}
