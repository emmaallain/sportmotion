import { useEffect, useState } from 'react';

import { useSettings } from '@/state/settingsStore';

/** True from the opening hour chosen in the settings until midnight. */
export function useEveningOpen(): boolean {
  const opening = useSettings((s) => s.gamesHour);
  const demo = useSettings((s) => s.demoEvening);
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return demo || hour >= opening;
}
