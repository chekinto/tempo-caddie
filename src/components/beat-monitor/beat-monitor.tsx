import React from 'react';
import { TempoCategory } from '../../types/tempo';
import { createSequence } from '../../utils';

interface BeatMonitorProps {
  readonly currentBar: number;
  readonly currentBeatInBar: number;
  readonly beatsPerBar: number;
  readonly isPlaying: boolean;
  readonly category: TempoCategory;
  readonly groupLabel: string;
  readonly trailingContent: React.ReactNode;
}

export const BeatMonitor: React.FC<BeatMonitorProps> = ({
  currentBar,
  currentBeatInBar,
  beatsPerBar,
  isPlaying,
  category,
  groupLabel,
  trailingContent,
}) => {
  const beatNumbers = createSequence(beatsPerBar, 1);
  const isThreeToOne = category === '3:1';

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="text-xs font-mono tabular-nums font-medium text-ink-muted whitespace-nowrap">
          Bar {currentBar}
        </span>
        <div className="flex items-center gap-1.5" role="group" aria-label={groupLabel}>
          {beatNumbers.map((beatNumber) => (
            <BeatBadge
              key={beatNumber}
              beatNumber={beatNumber}
              isCurrent={isPlaying && currentBeatInBar === beatNumber}
              isDownbeat={beatNumber === 1}
              isThreeToOne={isThreeToOne}
            />
          ))}
        </div>
      </div>
      {trailingContent}
    </div>
  );
};

interface BeatBadgeProps {
  readonly beatNumber: number;
  readonly isCurrent: boolean;
  readonly isDownbeat: boolean;
  readonly isThreeToOne: boolean;
}

const BeatBadge: React.FC<BeatBadgeProps> = ({
  beatNumber,
  isCurrent,
  isDownbeat,
  isThreeToOne,
}) => {
  const activeClass = isDownbeat
    ? isThreeToOne
      ? 'bg-long-game border-long-game-glow text-on-long-game font-semibold'
      : 'bg-short-game border-short-game-glow text-on-short-game font-semibold'
    : 'bg-ink border-ink text-canvas font-semibold';

  return (
    <span
      aria-current={isCurrent ? 'step' : undefined}
      className={`w-6 h-6 rounded-full text-xs font-mono tabular-nums flex items-center justify-center border transition-colors duration-75 ${
        isCurrent ? activeClass : 'bg-surface-elevated border-border text-ink-muted'
      }`}
    >
      {beatNumber}
    </span>
  );
};
