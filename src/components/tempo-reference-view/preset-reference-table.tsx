import React, { useId } from 'react';
import { TempoCategory, TempoPreset } from '../../types/tempo';

interface PresetReferenceTableProps {
  readonly title: string;
  readonly category: TempoCategory;
  readonly presets: readonly TempoPreset[];
}

export const PresetReferenceTable: React.FC<PresetReferenceTableProps> = ({
  title,
  category,
  presets,
}) => {
  const headingId = useId();
  const accentTextClass = category === '3:1' ? 'text-long-game-text' : 'text-short-game-text';

  return (
    <section aria-labelledby={headingId} className="instrument-panel overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <h3 id={headingId} className="text-sm font-semibold text-ink">
          {title}
        </h3>
        <span className="text-xs text-ink-muted font-mono">30 fps</span>
      </div>
      <table className="w-full text-left text-xs">
        <caption className="sr-only">{title} at 30 frames per second</caption>
        <thead>
          <tr className="border-b border-border text-ink-muted">
            <th scope="col" className="py-3 px-5 font-medium uppercase tracking-wider text-[11px]">
              Frames
            </th>
            <th scope="col" className="py-3 px-3 font-medium uppercase tracking-wider text-[11px]">
              Cycle
            </th>
            <th scope="col" className="py-3 px-3 font-medium uppercase tracking-wider text-[11px]">
              Target BPM
            </th>
            <th scope="col" className="py-3 px-5 font-medium uppercase tracking-wider text-[11px]">
              Feel
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {presets.map((preset) => (
            <tr key={preset.id} className="hover:bg-surface-elevated/50 transition-colors">
              <td className={`py-3 px-5 font-mono font-semibold tabular-nums ${accentTextClass}`}>
                {preset.label}
              </td>
              <td className="py-3 px-3 font-mono text-ink tabular-nums">
                {preset.cycleSec.toFixed(2)}s
              </td>
              <td className="py-3 px-3 font-mono text-ink tabular-nums">
                {Math.round(preset.referenceBpm)}
              </td>
              <td className="py-3 px-5 text-ink-muted">{preset.feelNote}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};
