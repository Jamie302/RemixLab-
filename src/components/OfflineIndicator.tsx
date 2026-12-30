import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-lg animate-panel-enter"
      style={{
        backgroundColor: '#2d200a',
        borderColor: '#b45309',
        color: '#fef3c7',
      }}
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Offline mode — local editing remains active</span>
    </div>
  );
}
