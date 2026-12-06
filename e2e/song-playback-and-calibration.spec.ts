import { expect, test } from '@playwright/test';
import { createBeatWavUpload } from './fixtures/audio-generator';

test.describe('Song Sync Playback, Scrubber, and Bar & BPM Calibration', () => {
  test('plays synced tracks, switches sync behavior, seeks via keyboard, and calibrates phase and BPM', async ({
    page,
  }) => {
    await page.goto('/');

    const trackOne = createBeatWavUpload({
      name: '01 - Tee_Box_Groove.wav',
      bpm: 120,
      durationSec: 8,
      beatsPerBar: 4,
    });
    const trackTwo = createBeatWavUpload({
      name: '02 - Iron_Cadence.wav',
      bpm: 112,
      durationSec: 8,
      beatsPerBar: 4,
    });

    await page.getByLabel('Upload audio files to playlist').setInputFiles([trackOne, trackTwo]);
    await expect(page.getByText('2 tracks synced')).toBeVisible({ timeout: 15_000 });

    const deck = page.getByRole('region', { name: 'Active Tour Tempo Deck' });
    await expect(deck.getByRole('button', { name: 'Play Synced Track' })).toBeVisible();

    // Start playback
    await deck.getByRole('button', { name: 'Play Synced Track' }).click();
    await expect(deck.getByRole('button', { name: 'Pause Sync' })).toBeVisible();

    // Lock to Preset Speed
    await deck.getByRole('button', { name: 'Lock to Preset Speed' }).click();
    await expect(deck.getByRole('button', { name: 'Lock to Preset Speed' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Seek via keyboard on waveform scrubber
    const scrubber = deck.getByRole('slider', { name: 'Seek song playback position' });
    await scrubber.focus();
    await page.keyboard.press('ArrowRight');
    await expect(scrubber).toHaveAttribute('aria-valuenow', /[4-8]/);

    // Set Bar 1 Here while playing, then reset before checking exact +25 ms phase nudge
    await deck.getByRole('button', { name: 'Set Bar 1 Here' }).click();
    await deck.getByRole('button', { name: 'Reset beat alignment' }).click();
    await expect(deck.getByText(/BPM · \+0 ms/)).toBeVisible();

    // Phase nudge & reset
    await deck.getByRole('button', { name: 'Nudge phase later by 25 ms' }).click();
    await expect(deck.getByText(/BPM · \+25 ms/)).toBeVisible();
    await deck.getByRole('button', { name: 'Reset beat alignment' }).click();
    await expect(deck.getByText(/BPM · \+0 ms/)).toBeVisible();

    // BPM step adjustment
    await deck.getByRole('button', { name: 'Increase BPM by 0.5' }).click();
    await deck.getByRole('button', { name: 'Shift 1 Beat' }).click();

    // Next track navigation
    await deck.getByRole('button', { name: 'Next synced song' }).click();
    await expect(deck.getByRole('button', { name: 'Pause Sync' })).toBeVisible();

    // Pause and switch to Standard Beep mode
    await deck.getByRole('button', { name: 'Pause Sync' }).click();
    await deck.getByRole('button', { name: 'Standard Beep' }).click();
    await expect(deck.getByRole('heading', { name: 'Standard Tour Tempo' })).toBeVisible();
  });
});
