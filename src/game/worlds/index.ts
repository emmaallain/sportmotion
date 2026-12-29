import { addDays, diffDays } from '../economy/dates';
import type { DayKey } from '../economy/dates';
import { settleMissedDays } from '../economy/streak';
import type { StreakState } from '../economy/types';

/** The two adventures of the app. Each one has its own save; only the active one earns. */
export type WorldId = 'city' | 'athletes';
export const WORLDS: readonly WorldId[] = ['city', 'athletes'];
export const isWorldId = (v: unknown): v is WorldId => WORLDS.includes(v as WorldId);
export const otherWorld = (w: WorldId): WorldId => (w === 'city' ? 'athletes' : 'city');

/** Leaving a world costs its streak nothing once per period of this many days. */
export const FREE_PAUSE_EVERY_DAYS = 7;

export interface WorldPause {
  leftDay: DayKey;
  /** Free pause: the day of departure is not judged. */
  free: boolean;
}

export interface WorldsState {
  version: 1;
  /** null until the player has chosen an adventure. */
  active: WorldId | null;
  lastSwitchDay: DayKey | null;
  /** When the active world was entered; earlier activities belong to the other world. */
  switchedAtMs: number | null;
  paused: Partial<Record<WorldId, WorldPause>>;
  lastFreePauseDay: Partial<Record<WorldId, DayKey>>;
}

export const INITIAL_WORLDS: WorldsState = {
  version: 1,
  active: null,
  lastSwitchDay: null,
  switchedAtMs: null,
  paused: {},
  lastFreePauseDay: {},
};

export function reviveWorlds(stored: unknown): WorldsState {
  const data = stored as Partial<WorldsState> | null;
  if (!data || typeof data !== 'object' || data.version !== 1) return INITIAL_WORLDS;
  if (data.active !== null && !isWorldId(data.active)) return INITIAL_WORLDS;
  return { ...INITIAL_WORLDS, ...data };
}

/** First choice of an adventure. It is not a switch: it does not use up the daily one. */
export function chooseWorld(state: WorldsState, world: WorldId): WorldsState {
  return state.active === null ? { ...state, active: world } : state;
}

/** One switch per day: coming back is only possible the next day. */
export function canSwitchWorld(state: WorldsState, today: DayKey): boolean {
  return state.active !== null && (state.lastSwitchDay === null || today > state.lastSwitchDay);
}

export function isNextPauseFree(state: WorldsState, today: DayKey): boolean {
  if (state.active === null) return true;
  const last = state.lastFreePauseDay[state.active];
  return last === undefined || diffDays(last, today) >= FREE_PAUSE_EVERY_DAYS;
}

export interface WorldSwitch {
  worlds: WorldsState;
  entered: WorldId;
  /** Pause that ends now, or null when the world is entered for the first time. */
  resumed: WorldPause | null;
}

export function switchWorld(state: WorldsState, today: DayKey, nowMs: number): WorldSwitch | null {
  if (!canSwitchWorld(state, today) || state.active === null) return null;
  const left = state.active;
  const entered = otherWorld(left);
  const free = isNextPauseFree(state, today);
  const { [entered]: resumed, ...paused } = state.paused;
  return {
    entered,
    resumed: resumed ?? null,
    worlds: {
      ...state,
      active: entered,
      lastSwitchDay: today,
      switchedAtMs: nowMs,
      paused: { ...paused, [left]: { leftDay: today, free } },
      lastFreePauseDay: free
        ? { ...state.lastFreePauseDay, [left]: today }
        : state.lastFreePauseDay,
    },
  };
}

/**
 * Streak of a world that is entered again. The days spent away are never missed days. After a
 * free pause neither the day of departure nor the day of return is judged; otherwise the day of
 * departure counts like any other (rest joker, or the streak starts over).
 */
export function resumeStreak(streak: StreakState, pause: WorldPause, today: DayKey): StreakState {
  if (streak.lastSettledDay === null) return streak;
  if (pause.free) return { ...streak, lastSettledDay: today };
  const judged = settleMissedDays(streak, addDays(pause.leftDay, 1)).streak;
  return { ...judged, lastSettledDay: addDays(today, -1) };
}

/** Does an activity belong to the active world? Only what started after a switch does. */
export function belongsToActiveWorld(state: WorldsState, startMs: number): boolean {
  return state.switchedAtMs === null || startMs >= state.switchedAtMs;
}
