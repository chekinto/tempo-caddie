import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { usePwaInstall } from '../../hooks/use-pwa-install';
import { IosInstallDialog } from './ios-install-dialog';

export const PwaInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePwaInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseDialog = () => {
    setShowIosGuide(false);
    triggerButtonRef.current?.focus();
  };

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-9 px-3.5 py-1.5 rounded-full border border-border-strong bg-surface-elevated hover:bg-surface-subtle text-xs font-semibold text-long-game-text flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
      >
        <Download aria-hidden="true" className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          ref={triggerButtonRef}
          type="button"
          onClick={() => setShowIosGuide(true)}
          className="min-h-9 px-3.5 py-1.5 rounded-full border border-border-strong bg-surface-elevated hover:bg-surface-subtle text-xs font-semibold text-long-game-text flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-long-game-text"
        >
          <Download aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Add to Home</span>
        </button>

        {showIosGuide && <IosInstallDialog onClose={handleCloseDialog} />}
      </>
    );
  }

  return null;
};
