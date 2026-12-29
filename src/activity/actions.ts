import type { ActivityType } from '@/game/economy';
import { currentDayStartMs } from '@/state/clock';
import { recordActivity, todaysActivities } from '@/state/activeDays';
import { activitiesSinceMs } from '@/state/worldActions';

import { nextFreeSlot } from './ActivityProvider';
import type { ManualEntry } from './ManualActivityProvider';
import { manualProvider, mockProvider } from './index';

type RecordResult = ReturnType<typeof recordActivity>;

function nextSlot(): number {
  const dayStart = currentDayStartMs();
  // after a change of world, only what starts from then on counts in the new one
  return Math.max(activitiesSinceMs(dayStart), nextFreeSlot(todaysActivities(), dayStart));
}

/** Simulator: a walk of `steps` steps. */
export function addSimulatedSteps(steps: number): RecordResult {
  const activity = mockProvider.simulateSteps(steps, nextSlot());
  return recordActivity(activity);
}

/** Simulator: a timed session. */
export function addSimulatedSession(type: ActivityType, durationMin: number): RecordResult {
  const activity = mockProvider.simulateSession(type, durationMin, nextSlot());
  return recordActivity(activity);
}

/** Simulator: exactly what the three daily quests ask for. */
export function addSimulatedFullDay(): void {
  addSimulatedSteps(5000);
  addSimulatedSession('strength', 30);
  addSimulatedSession('stretch', 15);
}

/** Manual entry (counted at 50 % by the engine). Returns null when the form is invalid. */
export function addManualActivity(entry: ManualEntry): RecordResult | null {
  const activity = manualProvider.createActivity(entry, nextSlot());
  if (!activity) return null;
  return recordActivity(activity);
}
