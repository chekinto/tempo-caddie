import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MixControls } from './mix-controls';

describe('MixControls', () => {
  it('allows changing cue sound, adjusting song/cue volumes, and muting tones', async () => {
    const user = userEvent.setup();
    const onChangeToneSound = vi.fn();
    const onChangeMusicVolume = vi.fn();
    const onChangeToneVolume = vi.fn();
    const onToggleMuteTones = vi.fn();

    render(
      <MixControls
        isSongMode
        toneSound="tour-tempo"
        breakStyle="off"
        musicVolume={0.8}
        toneVolume={0.85}
        breakVolume={0.7}
        tonesMuted={false}
        onChangeToneSound={onChangeToneSound}
        onChangeMusicVolume={onChangeMusicVolume}
        onChangeToneVolume={onChangeToneVolume}
        onChangeBreakVolume={vi.fn()}
        onToggleMuteTones={onToggleMuteTones}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Single Beep' }));
    expect(onChangeToneSound).toHaveBeenCalledWith('single-beep');

    const songSlider = screen.getByLabelText('Song Volume');
    fireEvent.change(songSlider, { target: { value: '0.5' } });
    expect(onChangeMusicVolume).toHaveBeenCalledWith(0.5);

    const cueSlider = screen.getByLabelText('Cues');
    fireEvent.change(cueSlider, { target: { value: '0.6' } });
    expect(onChangeToneVolume).toHaveBeenCalledWith(0.6);

    const muteButton = screen.getByRole('button', { name: 'Mute tempo tones' });
    expect(muteButton).toHaveAttribute('aria-pressed', 'false');
    await user.click(muteButton);
    expect(onToggleMuteTones).toHaveBeenCalledTimes(1);
  });

  it('shows Break Vol slider in standard beep mode when drum break is active', () => {
    render(
      <MixControls
        isSongMode={false}
        toneSound="tour-tempo"
        breakStyle="boom-bap"
        musicVolume={0.8}
        toneVolume={0.85}
        breakVolume={0.72}
        tonesMuted
        onChangeToneSound={vi.fn()}
        onChangeMusicVolume={vi.fn()}
        onChangeToneVolume={vi.fn()}
        onChangeBreakVolume={vi.fn()}
        onToggleMuteTones={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Break Vol')).toHaveAttribute('aria-valuetext', '72%');
    expect(screen.getByRole('button', { name: 'Unmute tempo tones' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByLabelText('Beep Vol')).toHaveAttribute('aria-valuetext', '0%');
  });
});
