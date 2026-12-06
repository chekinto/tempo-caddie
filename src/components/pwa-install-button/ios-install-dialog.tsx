import React, { useEffect, useId, useRef } from 'react';

interface IosInstallDialogProps {
  readonly onClose: () => void;
}

export const IosInstallDialog: React.FC<IosInstallDialogProps> = ({ onClose }) => {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleBackdropClick = (clickEvent: React.MouseEvent<HTMLDivElement>) => {
    if (clickEvent.target === clickEvent.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 backdrop-blur-sm p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="instrument-panel instrument-aura-long w-full max-w-sm p-6"
      >
        <h3 id={headingId} className="text-base font-display font-semibold text-ink">
          Install Cadence Links on iPhone / iPad
        </h3>
        <p className="mt-2 text-sm text-ink-muted leading-relaxed">
          1. Tap the <strong className="text-ink">Share</strong> icon in Safari&apos;s toolbar.
          <br />
          2. Scroll down and tap <strong className="text-ink">Add to Home Screen</strong> so your
          playlists work offline at the range.
        </p>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-11 rounded-full bg-long-game hover:bg-long-game-hover text-on-long-game text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-long-game-text"
        >
          Done
        </button>
      </div>
    </div>
  );
};
