import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SongRecord } from '../../types/tempo';
import { CalibrationControls } from './calibration-controls';

const SAMPLE_SONG: SongRecord = {
  id: 'song-1',
  title: 'Links Groove',
  fileName: 'links-groove.wav',
  fileSize: 2048,
  mimeType: 'audio/wav',
  addedAt: 1000,
  bpm: 100,
  meterFeel: 'duple',
  meterConfidence: 0.9,
  downbeatOffsetSec: 0,
  durationSec: 120,
  waveform: [0.5],
  autoCategory: '3:1',
  category: '3:1',
  presetId: '27/9',
  phaseNudgeSec: 0.025,
  syncReason: '100 BPM',
};

describe('CalibrationControls', () => {
  it('invokes phase nudge, beat shift, reset, BPM adjustments, and tap tempo callbacks', async () => {
    const user = userEvent.setup();
    const onNudgePhase = vi.fn();
    const onShiftBeat = vi.fn();
    const onResetPhase = vi.fn();
    const onAdjustBpm = vi.fn();

    render(
      <CalibrationControls
        activeSong={SAMPLE_SONG}
        onNudgePhase={onNudgePhase}
        onShiftBeat={onShiftBeat}
        onResetPhase={onResetPhase}
        onAdjustBpm={onAdjustBpm}
      />
    );

    expect(screen.getByText('100 BPM · +25 ms')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Nudge phase earlier by 25 ms' }));
    expect(onNudgePhase).toHaveBeenCalledWith('song-1', -0.025);

    await user.click(screen.getByRole('button', { name: 'Nudge phase later by 25 ms' }));
    expect(onNudgePhase).toHaveBeenCalledWith('song-1', 0.025);

    await user.click(screen.getByRole('button', { name: 'Shift 1 Beat' }));
    expect(onShiftBeat).toHaveBeenCalledWith('song-1');

    await user.click(screen.getByRole('button', { name: 'Reset beat alignment' }));
    expect(onResetPhase).toHaveBeenCalledWith('song-1');

    await user.click(screen.getByRole('button', { name: 'Decrease BPM by 0.5' }));
    expect(onAdjustBpm).toHaveBeenCalledWith('song-1', 99.5);

    await user.click(screen.getByRole('button', { name: 'Increase BPM by 0.5' }));
    expect(onAdjustBpm).toHaveBeenCalledWith('song-1', 100.5);

    await user.click(screen.getByRole('button', { name: 'Halve BPM' }));
    expect(onAdjustBpm).toHaveBeenCalledWith('song-1', 50);

    await user.click(screen.getByRole('button', { name: 'Double BPM' }));
    expect(onAdjustBpm).toHaveBeenCalledWith('song-1', 200);

    const nowSpy = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await user.click(screen.getByRole('button', { name: 'Tap BPM' }));
    nowSpy.mockReturnValue(1500);
    await user.click(screen.getByRole('button', { name: 'Tap BPM' }));
    expect(onAdjustBpm).toHaveBeenCalledWith('song-1', 120);
    expect(screen.getByRole('button', { name: 'Tap (2)' })).toBeInTheDocument();
    nowSpy.mockRestore();
  });
});
