import { create } from 'zustand';

import {
  isWorldsOnline,
  loadAthletes,
  resetAthletes,
  saveAthletes,
  sendAthletes,
} from '@/data/worldRepositories';
import { applyAthletes, createAthletesState } from '@/game/athletes';
import type {
  AthletesCommand,
  AthletesError,
  AthletesEvent,
  AthletesResult,
  AthletesState,
} from '@/game/athletes';

import { currentDayKey } from './clock';
import { activeWorld } from './worldStore';

type Listener<T> = (value: T, command: AthletesCommand) => void;
const eventListeners = new Set<Listener<AthletesEvent[]>>();
const errorListeners = new Set<Listener<AthletesError | { code: string }>>();

const subscribe = <T>(set: Set<T>, listener: T) => {
  set.add(listener);
  return () => {
    set.delete(listener);
  };
};
export const onAthletesEvents = (l: Listener<AthletesEvent[]>) => subscribe(eventListeners, l);
export const onAthletesError = (l: Listener<AthletesError | { code: string }>) =>
  subscribe(errorListeners, l);

export interface AthletesStore {
  village: AthletesState;
  hydrated: boolean;
  today: string;
  hydrate: () => Promise<void>;
  dispatch: (command: AthletesCommand, options?: { silent?: boolean }) => AthletesResult;
  adopt: (state: AthletesState, events?: AthletesEvent[]) => void;
  refreshDay: () => void;
  reset: () => Promise<void>;
}

let queue: Promise<void> = Promise.resolve();
let pending = 0;
let saving: Promise<void> = Promise.resolve();

const persist = (state: AthletesState) => {
  saving = saving.then(() => saveAthletes(state)).catch(() => undefined);
};
/** Resolves once everything sent and saved so far has landed. */
export const flushAthletes = () => queue.then(() => saving);

export const useAthletes = create<AthletesStore>((set, get) => ({
  village: createAthletesState(),
  hydrated: false,
  today: currentDayKey(),

  hydrate: async () => {
    const loaded = await loadAthletes().catch(() => null);
    set({ village: loaded ?? createAthletesState(), hydrated: true, today: currentDayKey() });
    get().refreshDay();
  },

  dispatch: (command, options) => {
    const today = currentDayKey();
    const before = get().village;
    const result = applyAthletes(before, command, { today, rand: Math.random });
    if (!result.ok) {
      if (!options?.silent) errorListeners.forEach((l) => l(result.error, command));
      return result;
    }
    if (result.state !== before || today !== get().today) {
      set({ village: result.state, today });
      persist(result.state);
    }
    if (result.events.length > 0) eventListeners.forEach((l) => l(result.events, command));

    if (isWorldsOnline() && command.type !== 'tick') {
      pending += 1;
      queue = queue.then(async () => {
        const reply = await sendAthletes(command, today);
        pending -= 1;
        // Adopt the server's state once nothing newer is in flight, or when it refused.
        if (reply.state && (!reply.ok || pending === 0)) {
          set({ village: reply.state });
          persist(reply.state);
        }
        if (!reply.ok) errorListeners.forEach((l) => l(reply.error, command));
      });
    }
    return result;
  },

  adopt: (village, events = []) => {
    set({ village, today: currentDayKey() });
    persist(village);
    if (events.length > 0) eventListeners.forEach((l) => l(events, { type: 'tick' }));
  },

  refreshDay: () => {
    // a paused world stands still: its missed days are not settled
    if (activeWorld() !== 'athletes') return;
    get().dispatch({ type: 'tick' });
    const today = currentDayKey();
    if (today !== get().today) set({ today });
  },

  reset: async () => {
    set({ village: createAthletesState(), today: currentDayKey() });
    await flushAthletes();
    await resetAthletes(currentDayKey());
  },
}));
