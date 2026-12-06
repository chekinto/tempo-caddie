import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WaveformScrubber } from './waveform-scrubber';

describe('WaveformScrubber', () => {
  it('exposes accessible slider attributes and formats current and total durations', () => {
    render(
      <WaveformScrubber
        waveform={[0.2, 0.5, 0.9, 0.4]}
        currentTimeSec={30}
        durationSec={120}
        category="3:1"
        onSeek={vi.fn()}
      />
    );

    const slider = screen.getByRole('slider', { name: 'Seek song playback position' });
    expect(slider).toHaveAttribute('aria-valuemin', '0');
    expect(slider).toHaveAttribute('aria-valuemax', '120');
    expect(slider).toHaveAttribute('aria-valuenow', '30');
    expect(slider).toHaveAttribute('aria-valuetext', '0:30 of 2:00');
    expect(screen.getByText('0:30')).toBeInTheDocument();
    expect(screen.getByText('2:00')).toBeInTheDocument();
  });

  it('supports keyboard seeking with Arrow, Page, Home, and End keys', async () => {
    const user = userEvent.setup();
    const handleSeek = vi.fn();

    render(
      <WaveformScrubber
        waveform={[0.4, 0.8]}
        currentTimeSec={30}
        durationSec={100}
        category="2:1"
        onSeek={handleSeek}
      />
    );

    const slider = screen.getByRole('slider', { name: 'Seek song playback position' });
    slider.focus();

    await user.keyboard('{ArrowRight}');
    expect(handleSeek).toHaveBeenLastCalledWith(35);

    await user.keyboard('{ArrowLeft}');
    expect(handleSeek).toHaveBeenLastCalledWith(25);

    await user.keyboard('{PageUp}');
    expect(handleSeek).toHaveBeenLastCalledWith(45);

    await user.keyboard('{Home}');
    expect(handleSeek).toHaveBeenLastCalledWith(0);

    await user.keyboard('{End}');
    expect(handleSeek).toHaveBeenLastCalledWith(100);
  });

  it('seeks proportionally on pointer click', () => {
    const handleSeek = vi.fn();
    render(
      <WaveformScrubber
        waveform={[0.5, 0.5]}
        currentTimeSec={0}
        durationSec={200}
        category="3:1"
        onSeek={handleSeek}
      />
    );

    const slider = screen.getByRole('slider', { name: 'Seek song playback position' });
    vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      width: 200,
      right: 300,
      top: 0,
      bottom: 50,
      height: 50,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.click(slider, { clientX: 200 });
    expect(handleSeek).toHaveBeenCalledWith(100);
  });
});
