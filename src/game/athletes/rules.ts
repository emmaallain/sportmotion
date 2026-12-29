import { addDays } from '../economy/dates';
import type { DayKey } from '../economy/dates';
import { evaluateDay } from '../economy/day';
import type { DayEvaluation } from '../economy/types';
import {
  ACTIVITY_DISCIPLINE,
  GAME_DISCIPLINES,
  SITES,
  STAGES,
  STARTING_GAMES,
  UPGRADE_SILVER,
  getCountry,
  getSite,
} from './catalog';
import type { DisciplineId, MiniGameId, SiteDef, SiteId, StageRequirement } from './catalog';
import { athletesDay } from './state';
import type { AthletesState, Medals } from './state';

export const QUEST_BRONZE = { walk: 20, sport: 20, stretch: 15 } as const;
export const QUEST_SILVER = 2;
export const FULL_DAY_BRONZE = 25;
export const FULL_DAY_GOLD = 1;
export const EXTRA_STEPS_PER_BRONZE = 500;
export const EXTRA_SPORT_MIN_PER_BRONZE = 3;
export const DAILY_BRONZE_CAP = 160;
export const STREAK_GOLD: Record<number, number> = { 3: 1, 7: 2, 14: 3, 30: 5 };

export const MAX_GAMES_PER_DAY = 3;
export const ATTEMPTS_PER_GAME = 3;
export const GOOD_SCORE = 40;
export const GREAT_SCORE = 80;
export const REGULAR_DAYS = 3;
export const REGULAR_WINDOW = 7;

/** Delegations the lodgings can host, per level. The player's own always has a place. */
export const LODGING_CAPACITY: readonly number[] = [1, 3, 8, 16];

export const siteLevel = (state: AthletesState, id: SiteId): number => state.sites[id] ?? 0;

/** What the movement of one day is worth, before the streak multiplier. */
export function dayMedals(day: DayEvaluation, restaurantLevel: number): Medals {
  const { quests, totals, fullDay } = day;
  let bronze = 0;
  let silver = 0;
  for (const id of ['walk', 'sport', 'stretch'] as const) {
    if (!quests[id].done) continue;
    bronze += QUEST_BRONZE[id];
    silver += QUEST_SILVER;
  }
  if (fullDay) bronze += FULL_DAY_BRONZE + 5 * restaurantLevel;
  bronze += Math.floor(Math.max(0, totals.steps - quests.walk.goal) / EXTRA_STEPS_PER_BRONZE);
  bronze += Math.floor(
    Math.max(0, totals.sportMin - quests.sport.goal) / EXTRA_SPORT_MIN_PER_BRONZE,
  );
  return { bronze: Math.min(DAILY_BRONZE_CAP, bronze), silver, gold: fullDay ? FULL_DAY_GOLD : 0 };
}

export const streakGold = (count: number): number =>
  STREAK_GOLD[count] ?? (count > 30 && count % 30 === 0 ? 5 : 0);

// ───────────────────────────── training ─────────────────────────────

export const MAX_DISCIPLINE_LEVEL = 5;
const MINUTES_PER_LEVEL = 60;

/** Level n needs 60 × (1 + 2 + … + n) minutes: 60, 180, 360, 600, 900. */
export function disciplineLevel(minutes: number): number {
  let level = 0;
  let need = 0;
  while (level < MAX_DISCIPLINE_LEVEL) {
    need += MINUTES_PER_LEVEL * (level + 1);
    if (minutes < need) break;
    level += 1;
  }
  return level;
}

export function minutesForLevel(level: number): number {
  return (MINUTES_PER_LEVEL * level * (level + 1)) / 2;
}

/** 0 … 0.25: how much real training helps in a mini-game. */
export function gameAssist(state: AthletesState, game: MiniGameId): number {
  const best = Math.max(...GAME_DISCIPLINES[game].map((d) => disciplineLevel(state.training[d])));
  return best * 0.05;
}

/** +10 % per level of a site training the discipline, +5 % per delegation strong in it (max 3). */
export function trainingFactor(state: AthletesState, discipline: DisciplineId): number {
  const sites = SITES.filter((s) => s.trains === discipline).reduce(
    (sum, s) => sum + siteLevel(state, s.id),
    0,
  );
  const hosts = state.delegations.filter((c) => getCountry(c)?.discipline === discipline).length;
  return 1 + 0.1 * sites + 0.05 * Math.min(3, hosts);
}

/** Minutes trained per discipline by the activities that count today. */
export function trainedMinutes(evaluation: DayEvaluation): Partial<Record<DisciplineId, number>> {
  const minutes: Partial<Record<DisciplineId, number>> = {};
  for (const a of evaluation.accepted) {
    const discipline = ACTIVITY_DISCIPLINE[a.type];
    minutes[discipline] = (minutes[discipline] ?? 0) + a.countedMin * a.factor;
  }
  return minutes;
}

// ───────────────────────────── evening games ─────────────────────────────

/** 5 000 steps open the evening; sport and stretching each add a game. */
export function gamesEarned(day: DayEvaluation): number {
  if (!day.quests.walk.done) return 0;
  return Math.min(
    MAX_GAMES_PER_DAY,
    1 + Number(day.quests.sport.done) + Number(day.quests.stretch.done),
  );
}

export function gamesLeft(state: AthletesState, today: DayKey): number {
  const day = athletesDay(state, today);
  return Math.max(0, gamesEarned(evaluateDay(day.activities)) - day.played.length);
}

export function unlockedGames(state: AthletesState): MiniGameId[] {
  const fromSites = SITES.filter((s) => s.game && siteLevel(state, s.id) > 0).map(
    (s) => s.game as MiniGameId,
  );
  return [...new Set([...STARTING_GAMES, ...fromSites])];
}

export const gameSilver = (score: number): number =>
  score >= GREAT_SCORE ? 2 : score >= GOOD_SCORE ? 1 : 0;

/** At least 3 complete days among the last 7 (today excluded: it is a rest day). */
export function isRegular(state: AthletesState, today: DayKey): boolean {
  let complete = 0;
  for (let i = 1; i <= REGULAR_WINDOW; i++) {
    if (state.days[addDays(today, -i)]?.completed) complete += 1;
  }
  return complete >= REGULAR_DAYS;
}

/** The recovery exercise replaces the games on a rest evening. */
export function canRecover(state: AthletesState, today: DayKey): boolean {
  const day = athletesDay(state, today);
  return !day.recovered && !evaluateDay(day.activities).quests.walk.done && isRegular(state, today);
}

// ───────────────────────────── village ─────────────────────────────

/** Level 2 opens with stage 2, level 3 with stage 4 (stage 3 for the lodgings). */
export const maxSiteLevel = (state: AthletesState, id: SiteId): number => {
  const def = getSite(id);
  if (!def) return 0;
  const cap =
    state.stage === 1 ? 1 : state.stage === 4 || (state.stage === 3 && id === 'lodgings') ? 3 : 2;
  return Math.min(def.levels.length, cap);
};

/** Price of the next level of a site, or null at the top. */
export function upgradePrice(def: SiteDef, level: number): Medals | null {
  const price = def.levels[level];
  if (price === undefined) return null;
  if (def.monument) return { bronze: 0, silver: 0, gold: price };
  return { bronze: price, silver: UPGRADE_SILVER[level] ?? 0, gold: 0 };
}

export const canPay = (medals: Medals, price: Medals): boolean =>
  medals.bronze >= price.bronze && medals.silver >= price.silver && medals.gold >= price.gold;

export interface StageProgress {
  requirement: StageRequirement;
  current: number;
  target: number;
  done: boolean;
}

export function stageProgress(state: AthletesState): StageProgress[] {
  const regular = SITES.filter((s) => !s.monument);
  return (STAGES[state.stage - 1]?.advance ?? []).map((requirement) => {
    let current = 0;
    let target = 0;
    switch (requirement.type) {
      case 'sites_built':
        current = regular.filter((s) => siteLevel(state, s.id) > 0).length;
        target = requirement.min;
        break;
      case 'sites_level':
        current = regular.filter((s) => siteLevel(state, s.id) >= requirement.level).length;
        target = regular.length;
        break;
      case 'delegations':
        current = state.delegations.length;
        target = requirement.min;
        break;
      case 'gold_earned':
        current = state.goldEarned;
        target = requirement.min;
        break;
    }
    return { requirement, current: Math.min(current, target), target, done: current >= target };
  });
}
