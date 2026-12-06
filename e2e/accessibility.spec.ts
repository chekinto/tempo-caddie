import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createBeatWavUpload } from './fixtures/audio-generator';

test.describe('Accessibility Compliance', () => {
  test('has zero WCAG A/AA axe violations across Playlists, Song Sync, and Tempo Guide views', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    // 1. Empty playlists + Standard Beep deck
    const emptyAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(emptyAudit.violations).toEqual([]);

    // 2. Populated playlist + Song Sync deck
    const sampleWav = createBeatWavUpload({
      name: '01 - Accessible_Groove.wav',
      bpm: 120,
      durationSec: 6,
      beatsPerBar: 4,
    });
    await page.getByLabel('Upload audio files to playlist').setInputFiles([sampleWav]);
    await expect(page.getByText('1 track synced')).toBeVisible({ timeout: 15_000 });

    const populatedAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(populatedAudit.violations).toEqual([]);

    // 3. Tempo Guide view
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Tempo Guide' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Tour Tempo 3:1 and 2:1 Sync Guide' })
    ).toBeVisible();

    const guideAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(guideAudit.violations).toEqual([]);
  });
});
