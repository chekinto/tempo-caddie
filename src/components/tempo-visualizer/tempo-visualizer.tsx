import React, { useId } from 'react';
import { Activity } from 'lucide-react';
import { LiveTempoSnapshot, TempoCategory, TempoPreset } from '../../types/tempo';
import { createSequence } from '../../utils';
import {
  DIAL_CENTER_X,
  DIAL_CENTER_Y,
  DIAL_CIRCUMFERENCE,
  DIAL_RADIUS,
  SubdivisionMarker,
  buildSubdivisionMarkers,
  computeLitTickCount,
  computeSweepProgress,
  getSwingPhaseLabel,
  getTopMarkerFraction,
  toDialPoint,
} from './arc-geometry';

interface TempoVisualizerProps {
  readonly category: TempoCategory;
  readonly preset: TempoPreset;
  readonly snapshot: LiveTempoSnapshot;
  readonly bpm?: number;
}

export const TempoVisualizer: React.FC<TempoVisualizerProps> = ({
  category,
  preset,
  snapshot,
  bpm,
}) => {
  const gradientId = useId();
  const isThreeToOne = category === '3:1';
  const accentStroke = isThreeToOne
    ? 'var(--color-long-game-glow)'
    : 'var(--color-short-game-glow)';
  const accentTextClass = isThreeToOne ? 'text-long-game-text' : 'text-short-game-text';

  const sweepFraction = computeSweepProgress(snapshot.phase, snapshot.swingProgress, category);
  const strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - sweepFraction);
  const topPoint = toDialPoint(getTopMarkerFraction(category));
  const startPoint = toDialPoint(0);
  const activeTipPoint = toDialPoint(sweepFraction);
  const showActiveSweep = snapshot.isPlaying && snapshot.phase !== 'idle' && sweepFraction > 0.005;

  const totalTicks = isThreeToOne ? 4 : 3;
  const litTicks = computeLitTickCount(snapshot, category);
  const phaseLabel = getSwingPhaseLabel(snapshot);
  const markers = buildSubdivisionMarkers(category);

  const statusText =
    snapshot.isPlaying && snapshot.phase === 'idle' && snapshot.nextSwingInSec > 0
      ? `Next cue ${snapshot.nextSwingInSec.toFixed(1)}s`
      : snapshot.isPlaying
        ? `${snapshot.subdivisionLabel} grid`
        : 'Ready';

  return (
    <div className="w-full flex flex-col items-center">
      {/* Precision 360° OLED Tempo Dial */}
      <div className="relative w-full max-w-72 aspect-square flex items-center justify-center">
        <svg
          viewBox="0 0 280 280"
          className="w-full h-full select-none overflow-visible"
          role="img"
          aria-label={`Tour Tempo ${category} swing cadence visualizer`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={isThreeToOne ? 'var(--color-long-game)' : 'var(--color-short-game)'}
              />
              <stop
                offset="65%"
                stopColor={
                  isThreeToOne ? 'var(--color-long-game-glow)' : 'var(--color-short-game-glow)'
                }
              />
              <stop offset="100%" stopColor="var(--color-short-game-glow)" />
            </linearGradient>
          </defs>

          {/* Subtle concentric orbital rings echoing precision hardware */}
          <circle
            cx={DIAL_CENTER_X}
            cy={DIAL_CENTER_Y}
            r={DIAL_RADIUS + 20}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="1"
            opacity="0.45"
          />
          <circle
            cx={DIAL_CENTER_X}
            cy={DIAL_CENTER_Y}
            r={DIAL_RADIUS + 34}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="1"
            opacity="0.2"
          />

          {/* Matte charcoal circular dial track */}
          <circle
            cx={DIAL_CENTER_X}
            cy={DIAL_CENTER_Y}
            r={DIAL_RADIUS}
            fill="none"
            stroke="var(--color-arc-track)"
            strokeWidth="11"
          />

          {/* Subtle resting ratio arc preview in standby (full luminous sweep during swing) */}
          <circle
            cx={DIAL_CENTER_X}
            cy={DIAL_CENTER_Y}
            r={DIAL_RADIUS}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={DIAL_CIRCUMFERENCE}
            strokeDashoffset={
              showActiveSweep
                ? strokeDashoffset
                : DIAL_CIRCUMFERENCE * (1 - getTopMarkerFraction(category))
            }
            opacity={showActiveSweep ? 1 : 0.34}
            transform={`rotate(-90 ${DIAL_CENTER_X} ${DIAL_CENTER_Y})`}
          />

          {/* 12 o'clock Takeaway / Impact Anchor */}
          <circle
            cx={startPoint.x}
            cy={startPoint.y}
            r={snapshot.activeCue === 1 || snapshot.activeCue === 3 ? 7.5 : 4.5}
            fill={
              snapshot.activeCue === 1 || snapshot.activeCue === 3
                ? accentStroke
                : 'var(--color-surface)'
            }
            stroke={accentStroke}
            strokeWidth="2"
          />

          {/* Top of Backswing Anchor (3:1 = 270°, 2:1 = 240°) */}
          <circle
            cx={topPoint.x}
            cy={topPoint.y}
            r={snapshot.activeCue === 2 ? 7.5 : 4.5}
            fill={snapshot.activeCue === 2 ? accentStroke : 'var(--color-surface)'}
            stroke={accentStroke}
            strokeWidth="2"
          />

          {/* Live glowing sweep tip */}
          {showActiveSweep && (
            <circle
              cx={activeTipPoint.x}
              cy={activeTipPoint.y}
              r="5.5"
              fill="var(--color-ink)"
              stroke={accentStroke}
              strokeWidth="2.5"
            />
          )}
        </svg>

        {/* Centered OLED Typography Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
          <div className="flex items-center gap-1.5 text-ink-muted mb-1.5">
            <Activity aria-hidden="true" className={`w-4 h-4 ${accentTextClass}`} />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em]">
              {category}
            </span>
          </div>

          <div className="text-4xl font-display font-semibold tracking-tight text-ink tabular-nums leading-none">
            {preset.label}
          </div>

          {/* Vertical mini-pill session ticks (inspired by hardware timer face) */}
          <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
            {createSequence(totalTicks).map((tickIndex) => {
              const isTickLit = tickIndex < litTicks;
              return (
                <span
                  key={tickIndex}
                  className={`w-1 h-2.5 rounded-full transition-colors duration-100 ${
                    isTickLit
                      ? isThreeToOne
                        ? 'bg-long-game-glow'
                        : 'bg-short-game-glow'
                      : 'bg-border-strong'
                  }`}
                />
              );
            })}
          </div>

          <div
            className={`mt-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] ${accentTextClass}`}
          >
            {phaseLabel}
          </div>

          <div className="mt-1 text-[11px] text-ink-muted font-mono tabular-nums">
            {snapshot.effectiveCycleSec.toFixed(2)}s cycle
            {bpm ? ` · ${Math.round(bpm)} BPM` : ''}
          </div>
        </div>
      </div>

      {/* Tactile 3-Cue Subdivision Strip */}
      <div className="w-full mt-4">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${markers.length}, minmax(0, 1fr))` }}
        >
          {markers.map((marker) => (
            <SubdivisionCell
              key={marker.index}
              marker={marker}
              isLit={marker.cueNumber !== 0 && snapshot.activeCue === marker.cueNumber}
              isThreeToOne={isThreeToOne}
            />
          ))}
        </div>
        <div className="mt-2.5 flex items-center justify-between text-xs text-ink-muted font-mono tabular-nums">
          <span>
            {isThreeToOne
              ? 'Backswing 3 units : Downswing 1 unit'
              : 'Backswing 2 units : Downswing 1 unit'}
          </span>
          <span>{statusText}</span>
        </div>
      </div>
    </div>
  );
};

interface SubdivisionCellProps {
  readonly marker: SubdivisionMarker;
  readonly isLit: boolean;
  readonly isThreeToOne: boolean;
}

const SubdivisionCell: React.FC<SubdivisionCellProps> = ({ marker, isLit, isThreeToOne }) => {
  const activeStyle = isThreeToOne
    ? 'bg-long-game text-on-long-game border-long-game-glow'
    : 'bg-short-game text-on-short-game border-short-game-glow';
  return (
    <div
      className={`py-1.5 px-1.5 rounded-full border text-center transition-colors duration-100 ${
        isLit ? activeStyle : 'bg-surface-elevated border-border text-ink-muted'
      }`}
    >
      <div className="text-[11px] font-medium whitespace-nowrap truncate">{marker.label}</div>
    </div>
  );
};
