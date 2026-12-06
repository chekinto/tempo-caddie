import { LiveTempoSnapshot, SwingPhase, TempoCategory } from '../../types/tempo';
import { clamp, createSequence } from '../../utils';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface SubdivisionMarker {
  readonly index: number;
  readonly label: string;
  readonly cueNumber: 0 | 1 | 2 | 3;
}

export const DIAL_CENTER_X = 140;
export const DIAL_CENTER_Y = 140;
export const DIAL_RADIUS = 100;
export const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
export const START_ANGLE_RAD = -Math.PI / 2;

export function toDialPoint(progressFraction: number, radius = DIAL_RADIUS): Point2D {
  const angleRad = START_ANGLE_RAD + progressFraction * Math.PI * 2;
  return {
    x: DIAL_CENTER_X + radius * Math.cos(angleRad),
    y: DIAL_CENTER_Y + radius * Math.sin(angleRad),
  };
}

export function getTopMarkerFraction(category: TempoCategory): number {
  return category === '3:1' ? 0.75 : 2 / 3;
}

export function computeSweepProgress(
  phase: SwingPhase,
  swingProgress: number,
  category: TempoCategory
): number {
  const topRatio = getTopMarkerFraction(category);
  if (phase === 'takeaway' || phase === 'backswing') {
    const backswingRatio = clamp(swingProgress / topRatio, 0, 1);
    const eased = 1 - Math.pow(1 - backswingRatio, 1.25);
    return eased * topRatio;
  }
  if (phase === 'top' || phase === 'downswing') {
    const downswingRatio = clamp((swingProgress - topRatio) / (1 - topRatio), 0, 1);
    const eased = Math.pow(downswingRatio, 1.3);
    return topRatio + eased * (1 - topRatio);
  }
  if (phase === 'impact') {
    return 1;
  }
  return 0;
}

export function computeLitTickCount(
  snapshot: Pick<LiveTempoSnapshot, 'isPlaying' | 'phase' | 'swingProgress'>,
  category: TempoCategory
): number {
  const totalTicks = category === '3:1' ? 4 : 3;
  if (!snapshot.isPlaying || snapshot.phase === 'idle') {
    return 0;
  }
  if (snapshot.phase === 'impact') {
    return totalTicks;
  }
  return clamp(Math.floor(snapshot.swingProgress * totalTicks) + 1, 1, totalTicks);
}

export function getSwingPhaseLabel(snapshot: Pick<LiveTempoSnapshot, 'phase' | 'isPlaying'>): string {
  switch (snapshot.phase) {
    case 'takeaway':
      return '1 · Takeaway';
    case 'backswing':
      return 'Backswing';
    case 'top':
      return '2 · Top';
    case 'downswing':
      return 'Downswing';
    case 'impact':
      return '3 · Impact';
    default:
      return snapshot.isPlaying ? 'Ready / Setup' : 'Standby';
  }
}

export function buildSubdivisionMarkers(category: TempoCategory): readonly SubdivisionMarker[] {
  const totalIntervals = category === '3:1' ? 4 : 3;
  const topMarkerIndex = category === '3:1' ? 3 : 2;
  const impactMarkerIndex = totalIntervals;

  return createSequence(totalIntervals + 1).map((markerIndex) => {
    if (markerIndex === 0) {
      return { index: markerIndex, label: '1 · Takeaway', cueNumber: 1 };
    }
    if (markerIndex === topMarkerIndex) {
      return { index: markerIndex, label: '2 · Top', cueNumber: 2 };
    }
    if (markerIndex === impactMarkerIndex) {
      return { index: markerIndex, label: '3 · Impact', cueNumber: 3 };
    }
    return { index: markerIndex, label: `Beat ${markerIndex + 1}`, cueNumber: 0 };
  });
}
