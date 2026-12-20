import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
      <div className="max-w-7xl mx-auto flex items-center gap-2">
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>You are offline. Showing your cached college mail summaries.</span>
      </div>
    </div>
  );
}
