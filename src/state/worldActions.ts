import {
  isWorldsOnline,
  loadWorlds,
  requestWorldSwitch,
  saveWorlds,
} from '@/data/worldRepositories';
import {
  INITIAL_WORLDS,
  belongsToActiveWorld,
  canSwitchWorld,
  chooseWorld,
  resumeStreak,
  switchWorld,
} from '@/game/worlds';
import type { WorldId, WorldsState } from '@/game/worlds';

import { flushAthletes, useAthletes } from './athletesStore';
import { currentDayKey, nowMs } from './clock';
import { flushSave, useGame } from './gameStore';
import { useSettings } from './settingsStore';
import { useUi } from './uiStore';
import { activeWorld, useWorlds } from './worldStore';

async function store(worlds: WorldsState): Promise<void> {
  useWorlds.setState({ worlds });
  await saveWorlds(worlds).catch(() => undefined);
}

/** Loads the selection and both saves. Called once when the app starts. */
export async function hydrateWorlds(): Promise<void> {
  // the demo calendar offset lives in the settings and must be known before any tick
  await Promise.resolve(useSettings.persist.rehydrate()).catch(() => undefined);
  const saved = await loadWorlds();
  useWorlds.setState({ worlds: saved ?? INITIAL_WORLDS });
  await useGame.getState().hydrate();
  await useAthletes.getState().hydrate();
  if (activeWorld() === 'city' && useWorlds.getState().worlds.active === null) {
    // Players from before the second world keep their city, without being asked.
    const { game } = useGame.getState();
    if (game.onboardingDone || game.starterBonusClaimed) await selectWorld('city');
  }
  useWorlds.setState({ hydrated: true });
}

/** First choice, on installation. */
export async function selectWorld(world: WorldId): Promise<void> {
  await store(chooseWorld(useWorlds.getState().worlds, world));
  if (isWorldsOnline()) await requestWorldSwitch(world, currentDayKey());
}

export const canSwitchNow = (): boolean =>
  canSwitchWorld(useWorlds.getState().worlds, currentDayKey());

export type SwitchOutcome = 'switched' | 'tomorrow' | 'network';

/** Pauses the active world and enters the other one (at most once a day). */
export async function switchActiveWorld(): Promise<SwitchOutcome> {
  const today = currentDayKey();
  const { worlds } = useWorlds.getState();
  // settle the days missed so far, while the world being left is still active
  refreshActiveDay();
  const change = switchWorld(worlds, today, nowMs());
  if (!change) return 'tomorrow';
  await Promise.all([flushSave(), flushAthletes()]);
  useUi.setState({ placement: null, selectedId: null, tutorial: null });

  if (isWorldsOnline()) {
    const reply = await requestWorldSwitch(change.entered, today);
    if (!reply.ok) return reply.code === 'one_switch_per_day' ? 'tomorrow' : 'network';
    await store(reply.worlds);
    await (change.entered === 'city' ? useGame : useAthletes).getState().hydrate();
    return 'switched';
  }

  if (change.resumed) {
    if (change.entered === 'city') {
      const { game, adopt } = useGame.getState();
      adopt({ ...game, streak: resumeStreak(game.streak, change.resumed, today) });
      await flushSave();
    } else {
      const { village, adopt } = useAthletes.getState();
      adopt({ ...village, streak: resumeStreak(village.streak, change.resumed, today) });
      await flushAthletes();
    }
  }
  await store(change.worlds);
  refreshActiveDay();
  return 'switched';
}

export function refreshActiveDay(): void {
  (activeWorld() === 'city' ? useGame : useAthletes).getState().refreshDay();
}

/** Earliest start of an activity that counts for the active world today. */
export function activitiesSinceMs(dayStartMs: number): number {
  const { worlds } = useWorlds.getState();
  return belongsToActiveWorld(worlds, dayStartMs)
    ? dayStartMs
    : Math.max(dayStartMs, worlds.switchedAtMs ?? dayStartMs);
}
