import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../audio/tempo-timing';
import { INITIAL_TEMPO_SNAPSHOT } from '../../types/tempo';
import { TempoVisualizer } from './tempo-visualizer';

describe('TempoVisualizer', () => {
  it('renders accessible SVG gauge, ratio readout, and all three Tour Tempo cue labels', () => {
    render(
      <TempoVisualizer
        category="3:1"
        preset={getPresetById('21/7')}
        snapshot={INITIAL_TEMPO_SNAPSHOT}
        bpm={120}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Tour Tempo 3:1 swing cadence visualizer' })
    ).toBeInTheDocument();
    expect(screen.getByText('Standby')).toBeInTheDocument();
    expect(screen.getByText('1 · Takeaway')).toBeInTheDocument();
    expect(screen.getAllByText('2 · Top').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('3 · Impact')).toBeInTheDocument();
    expect(screen.getByText('Backswing 3 units : Downswing 1 unit')).toBeInTheDocument();
  });

  it('displays live impact phase and countdown readout for 2:1 short game', () => {
    render(
      <TempoVisualizer
        category="2:1"
        preset={getPresetById('18/9')}
        snapshot={{
          ...INITIAL_TEMPO_SNAPSHOT,
          isPlaying: true,
          phase: 'impact',
          activeCue: 3,
          swingProgress: 1,
          subdivisionLabel: '18 / 9',
        }}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Tour Tempo 2:1 swing cadence visualizer' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('3 · Impact').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Backswing 2 units : Downswing 1 unit')).toBeInTheDocument();
    expect(screen.getByText('18 / 9 grid')).toBeInTheDocument();
  });
});
