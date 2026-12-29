import { addDays } from '../economy/dates';
import type { DayKey } from '../economy/dates';
import { applyMultiplier, evaluateDay } from '../economy/day';
import { mergeActivity } from '../economy/plausibility';
import { completeDay, settleMissedDays } from '../economy/streak';
import type { Activity, QuestId, RejectionReason } from '../economy/types';
import { COUNTRIES, MINI_GAMES, STAGES, getCountry, getSite } from './catalog';
import type { DisciplineId, MiniGameId, SiteId, StageId } from './catalog';
import {
  ATTEMPTS_PER_GAME,
  LODGING_CAPACITY,
  canPay,
  canRecover,
  dayMedals,
  gameSilver,
  gamesLeft,
  maxSiteLevel,
  siteLevel,
  stageProgress,
  streakGold,
  trainedMinutes,
  trainingFactor,
  unlockedGames,
  upgradePrice,
} from './rules';
import { NO_MEDALS, athletesDay } from './state';
import type { AthletesDay, AthletesState, Medals } from './state';

const DAY_HISTORY = 60;

export type AthletesCommand =
  | { type: 'tick' }
  | { type: 'choose_country'; code: string }
  | { type: 'add_activity'; activity: Activity }
  | { type: 'unlock_site'; site: SiteId }
  /** Builds the first level, or the next one. */
  | { type: 'upgrade_site'; site: SiteId }
  /** Draws the mini-games proposed for the next round. */
  | { type: 'draw_games' }
  | { type: 'choose_game'; game: MiniGameId }
  /** Sent when an attempt starts, so that leaving the game uses it up. */
  | { type: 'start_attempt' }
  | { type: 'end_attempt'; score: number }
  /** Cashes in the best attempt. */
  | { type: 'finish_game' }
  | { type: 'recover' };

export type AthletesEvent =
  | { type: 'activity_counted'; medals: Medals; reclassified: boolean; truncated: boolean }
  | { type: 'quest_completed'; quest: QuestId }
  | { type: 'full_day'; streak: number }
  | { type: 'joker_used'; count: number }
  | { type: 'streak_broken' }
  | { type: 'site_unlocked'; site: SiteId }
  | { type: 'site_built'; site: SiteId; level: number }
  | { type: 'delegation_arrived'; code: string }
  | { type: 'game_finished'; game: MiniGameId; score: number; silver: number }
  | { type: 'recovered'; silver: number }
  | { type: 'stage_reached'; stage: StageId };

export type AthletesError =
  | { code: 'activity_rejected'; reason: RejectionReason }
  | {
      code:
        | 'invalid'
        | 'locked'
        | 'insufficient_medals'
        | 'max_level'
        | 'no_games_left'
        | 'no_attempts_left'
        | 'not_available';
    };

export type AthletesResult =
  { ok: true; state: AthletesState; events: AthletesEvent[] } | { ok: false; error: AthletesError };

export interface AthletesContext {
  today: DayKey;
  rand: () => number;
}

const fail = (error: AthletesError): AthletesResult => ({ ok: false, error });

function pick<T>(from: readonly T[], count: number, rand: () => number): T[] {
  const pool = [...from];
  const out: T[] = [];
  while (out.length < count && pool.length > 0) {
    out.push(...pool.splice(Math.min(pool.length - 1, Math.floor(rand() * pool.length)), 1));
  }
  return out;
}

const withDay = (state: AthletesState, day: AthletesDay): AthletesState => ({
  ...state,
  days: { ...state.days, [day.key]: day },
});

function earn(state: AthletesState, medals: Medals): AthletesState {
  return {
    ...state,
    goldEarned: state.goldEarned + medals.gold,
    medals: {
      bronze: state.medals.bronze + medals.bronze,
      silver: state.medals.silver + medals.silver,
      gold: state.medals.gold + medals.gold,
    },
  };
}

/** A new country moves in when the lodgings have room. */
function welcome(state: AthletesState, rand: () => number, events: AthletesEvent[]): AthletesState {
  const capacity = LODGING_CAPACITY[siteLevel(state, 'lodgings')] ?? 1;
  if (state.delegations.length === 0 || state.delegations.length >= capacity) return state;
  const absent = COUNTRIES.filter((c) => !state.delegations.includes(c.code));
  const [country] = pick(absent, 1, rand);
  if (!country) return state;
  events.push({ type: 'delegation_arrived', code: country.code });
  return { ...state, delegations: [...state.delegations, country.code] };
}

/** The village moves to its next stage by itself as soon as the conditions are met. */
function advance(state: AthletesState, events: AthletesEvent[]): AthletesState {
  if (state.stage >= STAGES.length || !stageProgress(state).every((s) => s.done)) return state;
  const stage = (state.stage + 1) as StageId;
  events.push({ type: 'stage_reached', stage });
  return { ...state, stage };
}

function addActivity(
  state: AthletesState,
  activity: Activity,
  ctx: AthletesContext,
  events: AthletesEvent[],
): AthletesResult {
  if (!activity || typeof activity.id !== 'string' || !activity.id || activity.id.length > 64) {
    return fail({ code: 'invalid' });
  }
  const day = athletesDay(state, ctx.today);
  const activities = mergeActivity(day.activities, activity);
  if (!activities) return fail({ code: 'activity_rejected', reason: 'duplicate' });
  const before = evaluateDay(day.activities);
  const after = evaluateDay(activities);
  const rejection = after.rejected.find((r) => r.id === activity.id);
  if (rejection) return fail({ code: 'activity_rejected', reason: rejection.reason });

  // As in the city, only the difference with what the day already paid is granted.
  const worth = dayMedals(after, siteLevel(state, 'restaurant'));
  const granted: Medals = {
    bronze: Math.max(day.granted.bronze, applyMultiplier(worth.bronze, day.multiplier)),
    silver: Math.max(day.granted.silver, worth.silver),
    gold: Math.max(day.granted.gold, worth.gold),
  };
  const medals: Medals = {
    bronze: granted.bronze - day.granted.bronze,
    silver: granted.silver - day.granted.silver,
    gold: granted.gold - day.granted.gold,
  };

  const training = { ...state.training };
  const trained = { ...day.trained };
  for (const [key, minutes] of Object.entries(trainedMinutes(after))) {
    const discipline = key as DisciplineId;
    const gain = minutes - (trained[discipline] ?? 0);
    if (gain <= 0) continue;
    trained[discipline] = minutes;
    training[discipline] += Math.round(gain * trainingFactor(state, discipline));
  }

  let streak = state.streak;
  const newlyComplete = after.fullDay && !day.completed;
  if (newlyComplete) {
    streak = completeDay(streak, ctx.today);
    medals.gold += streakGold(streak.count);
  }

  const accepted = after.accepted.find((a) => a.id === activity.id);
  events.push({
    type: 'activity_counted',
    medals,
    reclassified: accepted?.reclassified ?? false,
    truncated: accepted !== undefined && accepted.countedMin < activity.durationMin,
  });
  for (const quest of ['walk', 'sport', 'stretch'] as const) {
    if (after.quests[quest].done && !before.quests[quest].done) {
      events.push({ type: 'quest_completed', quest });
    }
  }
  if (newlyComplete) events.push({ type: 'full_day', streak: streak.count });

  const oldest = addDays(ctx.today, -DAY_HISTORY);
  const kept = Object.entries(state.days).filter(([key]) => key >= oldest);
  let next: AthletesState = {
    ...earn(state, medals),
    streak,
    training,
    days: {
      ...Object.fromEntries(kept),
      [ctx.today]: {
        ...day,
        activities,
        granted,
        trained,
        completed: day.completed || after.fullDay,
      },
    },
  };
  if (newlyComplete) next = welcome(next, ctx.rand, events);
  return { ok: true, state: next, events };
}

function run(
  state: AthletesState,
  command: AthletesCommand,
  ctx: AthletesContext,
  events: AthletesEvent[],
): AthletesResult {
  const done = (next: AthletesState): AthletesResult => ({ ok: true, state: next, events });
  const day = athletesDay(state, ctx.today);

  switch (command.type) {
    case 'tick':
      return done(state);

    case 'choose_country': {
      if (!getCountry(command.code)) return fail({ code: 'invalid' });
      if (state.delegations.length > 0) return fail({ code: 'not_available' });
      return done({
        ...state,
        delegations: [command.code],
        medals: { ...state.medals, bronze: state.medals.bronze + 80 },
      });
    }

    case 'add_activity':
      return addActivity(state, command.activity, ctx, events);

    case 'unlock_site': {
      const def = getSite(command.site);
      if (!def || state.sites[def.id] !== undefined) return fail({ code: 'invalid' });
      if (def.stage > state.stage) return fail({ code: 'locked' });
      if (state.medals.silver < def.unlock) return fail({ code: 'insufficient_medals' });
      events.push({ type: 'site_unlocked', site: def.id });
      return done({
        ...state,
        medals: { ...state.medals, silver: state.medals.silver - def.unlock },
        sites: { ...state.sites, [def.id]: 0 },
      });
    }

    case 'upgrade_site': {
      const def = getSite(command.site);
      const level = def ? state.sites[def.id] : undefined;
      if (!def || level === undefined) return fail({ code: 'locked' });
      const price = upgradePrice(def, level);
      if (!price) return fail({ code: 'max_level' });
      if (level >= maxSiteLevel(state, def.id)) return fail({ code: 'locked' });
      if (!canPay(state.medals, price)) return fail({ code: 'insufficient_medals' });
      events.push({ type: 'site_built', site: def.id, level: level + 1 });
      let next: AthletesState = {
        ...state,
        medals: {
          bronze: state.medals.bronze - price.bronze,
          silver: state.medals.silver - price.silver,
          gold: state.medals.gold - price.gold,
        },
        sites: { ...state.sites, [def.id]: level + 1 },
      };
      if (def.id === 'lodgings') next = welcome(next, ctx.rand, events);
      return done(next);
    }

    case 'draw_games': {
      if (day.offer || day.current) return done(state);
      if (gamesLeft(state, ctx.today) <= 0) return fail({ code: 'no_games_left' });
      return done(withDay(state, { ...day, offer: pick(unlockedGames(state), 3, ctx.rand) }));
    }

    case 'choose_game': {
      if (!MINI_GAMES.includes(command.game) || !day.offer?.includes(command.game)) {
        return fail({ code: 'not_available' });
      }
      const current = { game: command.game, attempts: 0, best: 0 };
      return done(withDay(state, { ...day, offer: null, current }));
    }

    case 'start_attempt': {
      if (!day.current) return fail({ code: 'not_available' });
      if (day.current.attempts >= ATTEMPTS_PER_GAME) return fail({ code: 'no_attempts_left' });
      const current = { ...day.current, attempts: day.current.attempts + 1 };
      return done(withDay(state, { ...day, current }));
    }

    case 'end_attempt': {
      const { score } = command;
      if (!day.current || day.current.attempts === 0) return fail({ code: 'not_available' });
      if (!Number.isFinite(score) || score < 0 || score > 100) return fail({ code: 'invalid' });
      const best = Math.max(day.current.best, Math.round(score));
      return done(withDay(state, { ...day, current: { ...day.current, best } }));
    }

    case 'finish_game': {
      if (!day.current || day.current.attempts === 0) return fail({ code: 'not_available' });
      const { game, best } = day.current;
      const silver = gameSilver(best);
      events.push({ type: 'game_finished', game, score: best, silver });
      const played = [...day.played, { game, score: best, silver }];
      return done(
        earn(withDay(state, { ...day, current: null, played }), { ...NO_MEDALS, silver }),
      );
    }

    case 'recover': {
      if (!canRecover(state, ctx.today)) return fail({ code: 'not_available' });
      const silver = siteLevel(state, 'physio') > 0 ? 2 : 1;
      events.push({ type: 'recovered', silver });
      return done(earn(withDay(state, { ...day, recovered: true }), { ...NO_MEDALS, silver }));
    }

    default:
      return fail({ code: 'invalid' });
  }
}

/** Single entry point of the athletes' village, mirroring the city's `applyCommand`. Pure. */
export function applyAthletes(
  state: AthletesState,
  command: AthletesCommand,
  ctx: AthletesContext,
): AthletesResult {
  const events: AthletesEvent[] = [];
  const { streak, jokersUsed, broken } = settleMissedDays(state.streak, ctx.today);
  if (jokersUsed > 0) events.push({ type: 'joker_used', count: jokersUsed });
  if (broken) events.push({ type: 'streak_broken' });
  const settled = streak === state.streak ? state : { ...state, streak };
  const result = run(settled, command, ctx, events);
  if (!result.ok) return result;
  return { ok: true, state: advance(result.state, events), events };
}
