import type { Activity } from '@/game/economy';
import type { AthletesResult } from '@/game/athletes';
import type { CommandResult } from '@/game/engine';

import { useAthletes } from './athletesStore';
import { useGame } from './gameStore';
import { activeWorld, useActiveWorld } from './worldStore';

export interface DaySummary {
  activities: readonly Activity[];
  completed: boolean;
  /** Main currency won that day: Pulses in the city, bronze in the village. */
  gain: number;
}

export function useActiveDays(): { today: string; day: (key: string) => DaySummary | undefined } {
  const world = useActiveWorld();
  const cityToday = useGame((s) => s.today);
  const cityDays = useGame((s) => s.game.days);
  const villageToday = useAthletes((s) => s.today);
  const villageDays = useAthletes((s) => s.village.days);
  if (world === 'city') {
    return {
      today: cityToday,
      day: (key) => {
        const d = cityDays[key];
        return d && { activities: d.activities, completed: d.completed, gain: d.granted.pulses };
      },
    };
  }
  return {
    today: villageToday,
    day: (key) => {
      const d = villageDays[key];
      return d && { activities: d.activities, completed: d.completed, gain: d.granted.bronze };
    },
  };
}

export function todaysActivities(): readonly Activity[] {
  if (activeWorld() === 'city') {
    const { game, today } = useGame.getState();
    return game.days[today]?.activities ?? [];
  }
  const { village, today } = useAthletes.getState();
  return village.days[today]?.activities ?? [];
}

/** Sends an activity to the active world, and only to it. */
export function recordActivity(
  activity: Activity,
  options?: { silent?: boolean },
): CommandResult | AthletesResult {
  const command = { type: 'add_activity' as const, activity };
  return activeWorld() === 'city'
    ? useGame.getState().dispatch(command, options)
    : useAthletes.getState().dispatch(command, options);
}
