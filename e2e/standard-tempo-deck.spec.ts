import { expect, test } from '@playwright/test';

test.describe('Standard Tour Tempo Deck', () => {
  test('switches categories, presets, drum breaks, cadence, cue sounds, and mix controls', async ({
    page,
  }) => {
    await page.goto('/');

    const deck = page.getByRole('region', { name: 'Active Tour Tempo Deck' });
    await expect(deck.getByRole('heading', { name: 'Standard Tour Tempo' })).toBeVisible();
    await expect(deck.getByRole('button', { name: 'Song Sync' })).toBeDisabled();

    // Verify all three cue labels render in the visualizer
    await expect(deck.getByText('1 · Takeaway')).toBeVisible();
    await expect(deck.getByText('2 · Top', { exact: true }).first()).toBeVisible();
    await expect(deck.getByText('3 · Impact', { exact: true })).toBeVisible();

    // Switch to 2:1 Short Game and pick a preset
    await deck.getByRole('button', { name: '2:1 Short Game' }).click();
    await expect(deck.getByRole('button', { name: '18 / 9' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await deck.getByRole('button', { name: '20 / 10' }).click();
    await expect(deck.getByRole('button', { name: '20 / 10' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Toggle Drum Break styles and observe break volume slider visibility
    await expect(deck.getByLabel('Break Vol')).toBeVisible();
    await deck.getByRole('button', { name: 'Off' }).click();
    await expect(deck.getByLabel('Break Vol')).toHaveCount(0);
    await expect(deck.getByRole('button', { name: 'Start 2:1 Beeps' })).toBeVisible();

    await deck.getByRole('button', { name: 'Clean' }).click();
    await expect(deck.getByRole('button', { name: 'Start 2:1 + Break' })).toBeVisible();

    // Start & stop playback
    await deck.getByRole('button', { name: 'Start 2:1 + Break' }).click();
    await expect(deck.getByRole('button', { name: 'Stop Beeps' })).toBeVisible();
    await deck.getByRole('button', { name: 'Stop Beeps' }).click();
    await expect(deck.getByRole('button', { name: 'Start 2:1 + Break' })).toBeVisible();

    // Switch cue sound and toggle mute
    await deck.getByRole('button', { name: 'Single Beep' }).click();
    await expect(deck.getByRole('button', { name: 'Single Beep' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await deck.getByRole('button', { name: 'Mute tempo tones' }).click();
    await expect(deck.getByRole('button', { name: 'Unmute tempo tones' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await deck.getByRole('button', { name: 'Unmute tempo tones' }).click();
    await expect(deck.getByRole('button', { name: 'Mute tempo tones' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });
});
