/**
 * Balancing of the athletes' village: plays the real reducer day after day.
 *
 *   npm run simulate:athletes
 */
import {
  SITES,
  STAGES,
  applyAthletes,
  createAthletesState,
  gamesLeft,
  maxSiteLevel,
  siteLevel,
} from '../src/game/athletes';
import type { AthletesCommand, AthletesState } from '../src/game/athletes';
import { seededRandom } from '../src/game/economy/chest';
import { addDays } from '../src/game/economy/dates';
import type { ActivityType } from '../src/game/economy/types';

export interface AthletesProfile {
  name: string;
  steps: number;
  sportMin: number;
  stretchMin: number;
  /** Usual mini-game score; null: never plays. */
  score: number | null;
  restEvery?: number;
}

export const ATHLETES_PROFILES = {
  regular: {
    name: 'Régulier (3 quêtes par jour, joue le soir)',
    steps: 5000,
    sportMin: 30,
    stretchMin: 15,
    score: 60,
  },
  noGames: {
    name: 'Régulier qui ne joue jamais',
    steps: 5000,
    sportMin: 30,
    stretchMin: 15,
    score: null,
  },
  active: {
    name: 'Actif (9 000 pas, 50 min de sport)',
    steps: 9000,
    sportMin: 50,
    stretchMin: 20,
    score: 85,
  },
  relaxed: {
    name: 'Tranquille (6 jours sur 7)',
    steps: 5000,
    sportMin: 30,
    stretchMin: 15,
    score: 60,
    restEvery: 7,
  },
} satisfies Record<string, AthletesProfile>;

/** Day on which each next stage was reached. */
export function simulateAthletes(profile: AthletesProfile, maxDays = 260) {
  let state: AthletesState = createAthletesState();
  const rand = seededRandom(11);
  let today = '2026-01-01';
  let seq = 0;
  const reached: number[] = [];
  const send = (command: AthletesCommand) => {
    const result = applyAthletes(state, command, { today, rand });
    if (result.ok) state = result.state;
    return result.ok;
  };
  send({ type: 'choose_country', code: 'FR' });

  for (let d = 1; d <= maxDays && state.stage < STAGES.length; d++) {
    today = addDays('2026-01-01', d);
    send({ type: 'tick' });
    const base = Date.parse(`${today}T06:00:00Z`);
    const add = (type: ActivityType, hour: number, durationMin: number, steps?: number) =>
      send({
        type: 'add_activity',
        activity: {
          id: `s${++seq}`,
          type,
          source: 'healthkit',
          startMs: base + hour * 3_600_000,
          durationMin,
          steps,
        },
      });
    if (profile.restEvery && d % profile.restEvery === 0) send({ type: 'recover' });
    else {
      add('walk', 1, Math.round(profile.steps / 100), profile.steps);
      add(d % 2 ? 'strength' : 'cycling', 4, profile.sportMin);
      add('stretch', 8, profile.stretchMin);
    }
    while (profile.score !== null && gamesLeft(state, today) > 0) {
      send({ type: 'draw_games' });
      const game = state.days[today]?.offer?.[0];
      if (!game) break;
      send({ type: 'choose_game', game });
      send({ type: 'start_attempt' });
      send({ type: 'end_attempt', score: profile.score });
      send({ type: 'finish_game' });
    }
    for (const site of SITES)
      if (state.sites[site.id] === undefined) send({ type: 'unlock_site', site: site.id });
    // cheapest next level first, lodgings before anything else
    const wanted = SITES.filter(
      (s) => state.sites[s.id] !== undefined && siteLevel(state, s.id) < maxSiteLevel(state, s.id),
    ).sort(
      (a, b) =>
        Number(b.id === 'lodgings') - Number(a.id === 'lodgings') ||
        (a.levels[siteLevel(state, a.id)] ?? 0) - (b.levels[siteLevel(state, b.id)] ?? 0),
    );
    for (const site of wanted) send({ type: 'upgrade_site', site: site.id });
    while (reached.length < state.stage - 1) reached.push(d);
  }
  return { reached, state };
}

if (require.main === module) {
  console.log('Durée de chaque étape, en jours. Cibles : ~10, ~28, ~56 (profil Régulier)\n');
  for (const profile of Object.values(ATHLETES_PROFILES)) {
    const { reached, state } = simulateAthletes(profile);
    const durations = reached.map((day, i) => day - (reached[i - 1] ?? 0));
    console.log(
      `${profile.name}\n  ${durations.join(' | ')}   reste ${JSON.stringify(state.medals)}, or gagné ${state.goldEarned}`,
    );
  }
}
