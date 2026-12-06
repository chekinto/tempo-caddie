import React, { useRef } from 'react';
import { TempoCategory } from '../../types/tempo';
import { clamp, createSequence, formatDuration } from '../../utils';

interface WaveformScrubberProps {
  readonly waveform: readonly number[];
  readonly currentTimeSec: number;
  readonly durationSec: number;
  readonly category: TempoCategory;
  readonly onSeek: (targetSec: number) => void;
}

const FALLBACK_BARS = createSequence(64).map(() => 0.25);
const SMALL_SEEK_STEP_SEC = 5;
const LARGE_SEEK_STEP_SEC = 15;

function computeNextSeekFromKey(
  key: string,
  currentTimeSec: number,
  durationSec: number
): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(currentTimeSec + SMALL_SEEK_STEP_SEC, 0, durationSec);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(currentTimeSec - SMALL_SEEK_STEP_SEC, 0, durationSec);
    case 'PageUp':
      return clamp(currentTimeSec + LARGE_SEEK_STEP_SEC, 0, durationSec);
    case 'PageDown':
      return clamp(currentTimeSec - LARGE_SEEK_STEP_SEC, 0, durationSec);
    case 'Home':
      return 0;
    case 'End':
      return durationSec;
    default:
      return null;
  }
}

export const WaveformScrubber: React.FC<WaveformScrubberProps> = ({
  waveform,
  currentTimeSec,
  durationSec,
  category,
  onSeek,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isPointerDownRef = useRef(false);

  const progress = durationSec > 0 ? clamp(currentTimeSec / durationSec, 0, 1) : 0;
  const activeColor =
    category === '3:1' ? 'var(--color-long-game-glow)' : 'var(--color-short-game-glow)';
  const bars = waveform.length > 0 ? waveform : FALLBACK_BARS;

  const seekFromClientX = (clientX: number) => {
    const trackElement = trackRef.current;
    if (!trackElement || durationSec <= 0) {
      return;
    }
    const bounds = trackElement.getBoundingClientRect();
    if (bounds.width <= 0) {
      return;
    }
    const ratio = clamp((clientX - bounds.left) / bounds.width, 0, 1);
    onSeek(ratio * durationSec);
  };

  const handlePointerDown = (pointerEvent: React.PointerEvent<HTMLDivElement>) => {
    isPointerDownRef.current = true;
    seekFromClientX(pointerEvent.clientX);
  };

  const handlePointerMove = (pointerEvent: React.PointerEvent<HTMLDivElement>) => {
    if (isPointerDownRef.current) {
      seekFromClientX(pointerEvent.clientX);
    }
  };

  const handlePointerEnd = () => {
    isPointerDownRef.current = false;
  };

  const handleKeyDown = (keyEvent: React.KeyboardEvent<HTMLDivElement>) => {
    const nextSec = computeNextSeekFromKey(keyEvent.key, currentTimeSec, durationSec);
    if (nextSec !== null) {
      keyEvent.preventDefault();
      onSeek(nextSec);
    }
  };

  const valueText = `${formatDuration(currentTimeSec)} of ${formatDuration(durationSec)}`;

  return (
    <div className="w-full">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Seek song playback position"
        aria-valuemin={0}
        aria-valuemax={Math.round(durationSec)}
        aria-valuenow={Math.round(currentTimeSec)}
        aria-valuetext={valueText}
        onClick={(clickEvent) => seekFromClientX(clickEvent.clientX)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        className="relative h-14 w-full flex items-center gap-0.5 cursor-pointer select-none py-2 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text rounded"
      >
        {bars.map((peak, barIndex) => (
          <WaveformBar
            key={barIndex}
            peak={peak}
            isPlayed={(barIndex + 0.5) / bars.length <= progress}
            activeColor={activeColor}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-xs text-ink-muted font-mono tabular-nums">
        <span>{formatDuration(currentTimeSec)}</span>
        <span>{formatDuration(durationSec)}</span>
      </div>
    </div>
  );
};

interface WaveformBarProps {
  readonly peak: number;
  readonly isPlayed: boolean;
  readonly activeColor: string;
}

const WaveformBar: React.FC<WaveformBarProps> = ({ peak, isPlayed, activeColor }) => {
  const heightPercent = clamp(Math.round(peak * 100), 14, 100);
  return (
    <div className="flex-1 flex items-center justify-center h-full">
      <div
        className="w-full rounded-xs transition-colors duration-75"
        style={{
          height: `${heightPercent}%`,
          backgroundColor: isPlayed ? activeColor : 'var(--color-waveform-idle)',
        }}
      />
    </div>
  );
};
