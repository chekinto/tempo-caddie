import React from 'react';
import { getPresetsForCategory } from '../../audio/tempo-timing';
import { PresetReferenceTable } from './preset-reference-table';

interface TempoReferenceViewProps {
  readonly onBackToPlayer: () => void;
}

export const TempoReferenceView: React.FC<TempoReferenceViewProps> = ({ onBackToPlayer }) => {
  const fullSwingPresets = getPresetsForCategory('3:1');
  const shortGamePresets = getPresetsForCategory('2:1');

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-border">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Tour Tempo 3:1 and 2:1 Sync Guide
          </h1>
          <p className="mt-2 text-sm text-ink-muted max-w-2xl leading-relaxed">
            Every song you add is analyzed for BPM, duple versus triple meter feel, and downbeat
            phase so it routes cleanly to either your Full Swing or Short Game playlist.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToPlayer}
          className="min-h-10 px-5 py-2 rounded-full bg-long-game hover:bg-long-game-hover text-on-long-game text-xs font-semibold uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text"
        >
          Back to Playlists
        </button>
      </div>

      <section aria-label="Auto-sync category overview" className="grid md:grid-cols-2 gap-6">
        <article className="instrument-panel instrument-aura-long p-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-long-game-text">
            Category 01 · Full Swing
          </div>
          <h2 className="mt-1.5 text-lg font-semibold text-ink">
            3:1 Long Game (Driver through Irons)
          </h2>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">
            The full swing takes 3 equal time units from takeaway to the top of the backswing, and 1
            unit from the top to impact (4 total subdivisions). Tracks in 4/4 duple time between 88
            and 160 BPM naturally subdivide into 3:1 eighth-note or quarter-note swing cycles.
          </p>
        </article>

        <article className="instrument-panel instrument-aura-short p-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-short-game-text">
            Category 02 · Short Game
          </div>
          <h2 className="mt-1.5 text-lg font-semibold text-ink">
            2:1 Short Game (Pitching, Chipping, Putting)
          </h2>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">
            Finesse wedges and putting strokes use a symmetrical 2:1 pendulum: 2 units backswing, 1
            unit downswing (3 total subdivisions). Songs with 3/4 waltz time, 6/8 triplet feel, or
            slower relaxed pockets under 88 BPM sync directly to 2:1.
          </p>
        </article>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <PresetReferenceTable
          title="3:1 Full Swing Frame Speeds"
          category="3:1"
          presets={fullSwingPresets}
        />
        <PresetReferenceTable
          title="2:1 Short Game Frame Speeds"
          category="2:1"
          presets={shortGamePresets}
        />
      </div>
    </div>
  );
};
