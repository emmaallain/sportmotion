import { useEffect, useState } from 'react';

import { msUntilLocalMidnight } from '@/game/economy';

function formatCountdown(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(totalMin / 60)} h ${String(totalMin % 60).padStart(2, '0')}`;
}

/** Time left before midnight, refreshed twice a minute. */
export function useCountdown(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return formatCountdown(msUntilLocalMidnight(now));
}
