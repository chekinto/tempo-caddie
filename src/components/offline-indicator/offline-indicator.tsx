import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/use-online-status';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full bg-surface-elevated border border-border-strong text-ink px-4 py-2 text-xs font-medium shadow-xl"
    >
      <WifiOff aria-hidden="true" className="w-3.5 h-3.5 text-short-game-text" />
      <span>Offline Mode · Local playlists active</span>
    </div>
  );
};
