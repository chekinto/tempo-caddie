import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { SongRecord } from '../../types/tempo';
import { clamp, formatBpm, formatSignedMilliseconds } from '../../utils';
import { calculateTappedBpm, recordTapTimestamp } from './tap-tempo';

interface CalibrationControlsProps {
  readonly activeSong: SongRecord;
  readonly onNudgePhase: (songId: string, deltaSec: number) => void;
  readonly onShiftBeat: (songId: string) => void;
  readonly onResetPhase: (songId: string) => void;
  readonly onAdjustBpm: (songId: string, nextBpm: number) => void;
}

const STEPPER_SQUARE_CLASS =
  'min-h-10 min-w-10 px-2.5 py-1.5 rounded-xl border border-border-strong bg-surface-elevated hover:bg-surface-subtle hover:border-border-hover text-xs font-mono font-medium text-ink flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text';

const UTILITY_PILL_CLASS =
  'min-h-9 px-3 py-1.5 rounded-full border border-border bg-surface-elevated hover:bg-surface-subtle hover:border-border-strong text-xs font-medium text-ink transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text';

export const CalibrationControls: React.FC<CalibrationControlsProps> = ({
  activeSong,
  onNudgePhase,
  onShiftBeat,
  onResetPhase,
  onAdjustBpm,
}) => {
  const tapTimesRef = useRef<readonly number[]>([]);
  const resetTimerRef = useRef<number | null>(null);
  const [tapCount, setTapCount] = useState(0);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleTapTempo = () => {
    const nowMs = performance.now();
    const updatedTaps = recordTapTimestamp(tapTimesRef.current, nowMs);
    tapTimesRef.current = updatedTaps;
    setTapCount(updatedTaps.length);

    const tappedBpm = calculateTappedBpm(updatedTaps);
    if (tappedBpm !== null) {
      onAdjustBpm(activeSong.id, tappedBpm);
    }

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setTapCount(0);
      resetTimerRef.current = null;
    }, 2300);
  };

  return (
    <div className="pt-5 border-t border-border flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          Bar &amp; BPM Calibration
        </span>
        <span className="text-xs text-ink-muted font-mono tabular-nums">
          {formatBpm(activeSong.bpm)} BPM · {formatSignedMilliseconds(activeSong.phaseNudgeSec)}
        </span>
      </div>

      {/* Hardware Stepper Dial Row (inspired by tactile - [25] + session control) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          role="group"
          aria-label="BPM calibration controls"
          className="rounded-2xl bg-surface-elevated border border-border p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Decrease BPM by 0.5"
              onClick={() => onAdjustBpm(activeSong.id, clamp(activeSong.bpm - 0.5, 45, 200))}
              className={STEPPER_SQUARE_CLASS}
            >
              <Minus aria-hidden="true" className="w-3.5 h-3.5" />
              <span className="sr-only">-0.5</span>
            </button>
            <div className="text-center">
              <div className="text-xl font-display font-semibold text-ink tabular-nums leading-tight">
                {formatBpm(activeSong.bpm)}
              </div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">BPM</div>
            </div>
            <button
              type="button"
              aria-label="Increase BPM by 0.5"
              onClick={() => onAdjustBpm(activeSong.id, clamp(activeSong.bpm + 0.5, 45, 200))}
              className={STEPPER_SQUARE_CLASS}
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" />
              <span className="sr-only">+0.5</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              aria-label="Halve BPM"
              onClick={() => onAdjustBpm(activeSong.id, clamp(activeSong.bpm * 0.5, 45, 200))}
              className={`${UTILITY_PILL_CLASS} font-mono`}
            >
              1/2x
            </button>
            <button
              type="button"
              aria-label="Double BPM"
              onClick={() => onAdjustBpm(activeSong.id, clamp(activeSong.bpm * 2, 45, 200))}
              className={`${UTILITY_PILL_CLASS} font-mono`}
            >
              2x
            </button>
            <button
              type="button"
              onClick={handleTapTempo}
              className={`${UTILITY_PILL_CLASS} font-semibold`}
            >
              {tapCount > 1 ? `Tap (${tapCount})` : 'Tap BPM'}
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Phase alignment controls"
          className="rounded-2xl bg-surface-elevated border border-border p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Nudge phase earlier by 25 ms"
              onClick={() => onNudgePhase(activeSong.id, -0.025)}
              className={STEPPER_SQUARE_CLASS}
            >
              <Minus aria-hidden="true" className="w-3.5 h-3.5" />
              <span>25</span>
            </button>
            <div className="text-center">
              <div className="text-xl font-display font-semibold text-ink tabular-nums leading-tight">
                {formatSignedMilliseconds(activeSong.phaseNudgeSec)}
              </div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Phase</div>
            </div>
            <button
              type="button"
              aria-label="Nudge phase later by 25 ms"
              onClick={() => onNudgePhase(activeSong.id, 0.025)}
              className={STEPPER_SQUARE_CLASS}
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" />
              <span>25</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onShiftBeat(activeSong.id)}
              className={UTILITY_PILL_CLASS}
            >
              Shift 1 Beat
            </button>
            <button
              type="button"
              onClick={() => onResetPhase(activeSong.id)}
              aria-label="Reset beat alignment"
              className={`${UTILITY_PILL_CLASS} flex items-center justify-center gap-1.5 text-ink-muted hover:text-ink`}
            >
              <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
