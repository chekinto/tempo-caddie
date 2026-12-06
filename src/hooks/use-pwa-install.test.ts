import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BeforeInstallPromptEvent, usePwaInstall } from './use-pwa-install';

describe('usePwaInstall', () => {
  it('captures beforeinstallprompt and completes accepted installs', async () => {
    const { result } = renderHook(() => usePwaInstall());
    expect(result.current.isInstallable).toBe(false);

    const promptSpy = vi.fn().mockResolvedValue(undefined);
    const promptEvent = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;
    promptEvent.prompt = promptSpy;
    promptEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(promptEvent);
    });
    expect(result.current.isInstallable).toBe(true);

    let accepted = false;
    await act(async () => {
      accepted = await result.current.install();
    });
    expect(promptSpy).toHaveBeenCalledTimes(1);
    expect(accepted).toBe(true);
    expect(result.current.isInstalled).toBe(true);
    expect(result.current.isInstallable).toBe(false);
  });

  it('marks app installed when appinstalled event fires', () => {
    const { result } = renderHook(() => usePwaInstall());
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(result.current.isInstalled).toBe(true);
  });
});
