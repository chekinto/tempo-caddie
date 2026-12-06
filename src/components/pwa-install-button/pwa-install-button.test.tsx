import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as installHook from '../../hooks/use-pwa-install';
import { PwaInstallButton } from './pwa-install-button';

describe('PwaInstallButton', () => {
  it('renders nothing when already installed or unsupported', () => {
    vi.spyOn(installHook, 'usePwaInstall').mockReturnValue({
      isInstallable: false,
      isInstalled: true,
      isIOS: false,
      install: vi.fn(),
    });
    const { container } = render(<PwaInstallButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it('triggers browser install prompt when installable', async () => {
    const user = userEvent.setup();
    const installSpy = vi.fn().mockResolvedValue(true);
    vi.spyOn(installHook, 'usePwaInstall').mockReturnValue({
      isInstallable: true,
      isInstalled: false,
      isIOS: false,
      install: installSpy,
    });

    render(<PwaInstallButton />);
    await user.click(screen.getByRole('button', { name: 'Install App' }));
    expect(installSpy).toHaveBeenCalledTimes(1);
  });

  it('opens an accessible modal dialog on iOS and closes with Escape or Done button', async () => {
    const user = userEvent.setup();
    vi.spyOn(installHook, 'usePwaInstall').mockReturnValue({
      isInstallable: false,
      isInstalled: false,
      isIOS: true,
      install: vi.fn(),
    });

    render(<PwaInstallButton />);
    await user.click(screen.getByRole('button', { name: 'Add to Home' }));

    const dialog = screen.getByRole('dialog', {
      name: 'Install Cadence Links on iPhone / iPad',
    });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add to Home' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
