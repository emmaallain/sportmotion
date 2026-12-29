import { create } from 'zustand';

import { INITIAL_WORLDS } from '@/game/worlds';
import type { WorldId, WorldsState } from '@/game/worlds';

/** Which adventure is active. Changed only through `worldActions`. */
export interface WorldStore {
  worlds: WorldsState;
  hydrated: boolean;
}

export const useWorlds = create<WorldStore>(() => ({ worlds: INITIAL_WORLDS, hydrated: false }));

/** The active world; the city until a choice is made (it is the original game). */
export const useActiveWorld = (): WorldId => useWorlds((s) => s.worlds.active ?? 'city');
export const activeWorld = (): WorldId => useWorlds.getState().worlds.active ?? 'city';
