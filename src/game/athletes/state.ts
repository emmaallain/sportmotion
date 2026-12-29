import type { DayKey } from '../economy/dates';
import { INITIAL_STREAK, multiplierForStreak } from '../economy/streak';
import type { Activity, StreakState } from '../economy/types';
import type { DisciplineId, MiniGameId, SiteId, StageId } from './catalog';

export const ATHLETES_VERSION = 1;

export interface Medals {
  bronze: number;
  silver: number;
  gold: number;
}
export type MedalId = keyof Medals;
export const NO_MEDALS: Medals = { bronze: 0, silver: 0, gold: 0 };

export interface PlayedGame {
  game: MiniGameId;
  /** 0–100, best of the attempts. */
  score: number;
  silver: number;
}

export interface CurrentGame {
  game: MiniGameId;
  attempts: number;
  best: number;
}

export interface AthletesDay {
  key: DayKey;
  activities: Activity[];
  multiplier: number;
  /** Already credited today (bronze is after the streak multiplier). */
  granted: Medals;
  /** Minutes of training already credited per discipline. */
  trained: Partial<Record<DisciplineId, number>>;
  completed: boolean;
  /** Mini-games proposed for the next round; kept until one is chosen (no re-roll). */
  offer: MiniGameId[] | null;
  current: CurrentGame | null;
  played: PlayedGame[];
  recovered: boolean;
}

export interface AthletesState {
  version: number;
  stage: StageId;
  medals: Medals;
  /** Gold won since the beginning: spending it never sets the village back. */
  goldEarned: number;
  streak: StreakState;
  days: Record<DayKey, AthletesDay>;
  /** Missing: locked parcel. 0: open parcel, nothing built yet. */
  sites: Partial<Record<SiteId, number>>;
  /** Country codes in order of arrival; the player's own comes first. */
  delegations: string[];
  /** Training minutes per discipline. */
  training: Record<DisciplineId, number>;
}

export function createAthletesState(): AthletesState {
  return {
    version: ATHLETES_VERSION,
    stage: 1,
    medals: NO_MEDALS,
    goldEarned: 0,
    streak: INITIAL_STREAK,
    days: {},
    sites: { lodgings: 0 },
    delegations: [],
    training: { athletics: 0, endurance: 0, strength: 0, precision: 0, team: 0 },
  };
}

export function reviveAthletes(stored: unknown): AthletesState | null {
  const data = stored as Partial<AthletesState> | null;
  if (!data || typeof data !== 'object' || data.version !== ATHLETES_VERSION) return null;
  if (!data.medals || !data.sites || !Array.isArray(data.delegations)) return null;
  return { ...createAthletesState(), ...data };
}

export function athletesDay(state: AthletesState, today: DayKey): AthletesDay {
  return (
    state.days[today] ?? {
      key: today,
      activities: [],
      multiplier: multiplierForStreak(state.streak.count),
      granted: NO_MEDALS,
      trained: {},
      completed: false,
      offer: null,
      current: null,
      played: [],
      recovered: false,
    }
  );
}
