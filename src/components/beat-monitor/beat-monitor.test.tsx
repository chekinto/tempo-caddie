import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BeatMonitor } from './beat-monitor';

describe('BeatMonitor', () => {
  it('displays current bar, beat indicators, and active beat step', () => {
    render(
      <BeatMonitor
        currentBar={3}
        currentBeatInBar={2}
        beatsPerBar={4}
        isPlaying
        category="3:1"
        groupLabel="Beat in bar"
        trailingContent={<span>120 BPM</span>}
      />
    );

    expect(screen.getByText('Bar 3')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Beat in bar' })).toBeInTheDocument();
    expect(screen.getByText('2')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('1')).not.toHaveAttribute('aria-current');
    expect(screen.getByText('120 BPM')).toBeInTheDocument();
  });
});
