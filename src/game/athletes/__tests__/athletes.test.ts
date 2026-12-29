import { addDays, evaluateDay, seededRandom } from '../../economy';
import type { ActivityType } from '../../economy';
import {
  COUNTRIES,
  MINI_GAMES,
  SITES,
  applyAthletes,
  canRecover,
  createAthletesState,
  dayMedals,
  disciplineLevel,
  flagEmoji,
  gameAssist,
  gamesLeft,
  reviveAthletes,
  stageProgress,
} from '../index';
import type { AthletesCommand, AthletesEvent, AthletesState } from '../index';

const D = '2026-05-01';
let seq = 0;
const attempt = (s: AthletesState, c: AthletesCommand, today = D) =>
  applyAthletes(s, c, { today, rand: seededRandom(3) });
function ok(s: AthletesState, c: AthletesCommand, today = D): AthletesState {
  const r = attempt(s, c, today);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.state;
}
function error(s: AthletesState, c: AthletesCommand, today = D) {
  const r = attempt(s, c, today);
  if (r.ok) throw new Error('expected a refusal');
  return r.error.code;
}
const act = (
  type: ActivityType,
  hour: number,
  durationMin: number,
  steps?: number,
): AthletesCommand => ({
  type: 'add_activity',
  activity: {
    id: `a${++seq}`,
    type,
    source: 'healthkit',
    startMs: Date.parse(`${D}T00:00:00Z`) + hour * 3_600_000,
    durationMin,
    steps,
  },
});
const walk = () => act('walk', 7, 50, 5000);
const start = () => ok(createAthletesState(), { type: 'choose_country', code: 'FR' });
const fullDay = (s: AthletesState, today = D) =>
  [walk(), act('strength', 10, 30), act('yoga', 12, 15)].reduce((acc, c) => ok(acc, c, today), s);
const rich = (over: Partial<AthletesState> = {}): AthletesState => ({
  ...start(),
  medals: { bronze: 99_999, silver: 9_999, gold: 999 },
  ...over,
});

describe('medals from movement', () => {
  it('pays bronze and silver per quest, gold for the full day, differences only', () => {
    const base = start();
    const a = ok(base, walk());
    expect(a.medals).toEqual({ bronze: base.medals.bronze + 20, silver: 2, gold: 0 });
    const full = fullDay(base);
    expect(full.medals).toEqual({ bronze: base.medals.bronze + 80, silver: 6, gold: 1 });
    expect(full.streak.count).toBe(1);
  });

  it('caps base bronze at 160 a day', () => {
    const day = evaluateDay([
      { id: 'w', type: 'walk', source: 'healthkit', startMs: 0, durationMin: 400, steps: 48_000 },
      { id: 'c', type: 'cycling', source: 'healthkit', startMs: 3e7, durationMin: 300 },
    ]);
    expect(dayMedals(day, 0).bronze).toBe(160);
  });

  it('multiplies bronze by the streak and adds gold at 3 and 7 days', () => {
    let s = start();
    for (let i = 0; i < 7; i++) s = fullDay(s, addDays(D, i));
    // 3 days ×1, then 4 days ×1.5
    expect(s.medals.bronze).toBe(80 + 3 * 80 + 4 * 120);
    expect(s.goldEarned).toBe(7 + 1 + 2);
    expect(s.streak.jokers).toBe(1);
  });

  it('refuses implausible and duplicate activities', () => {
    const s = start();
    expect(error(s, act('run', 8, 20, 9000))).toBe('activity_rejected');
    const w = walk();
    expect(error(ok(s, w), w)).toBe('activity_rejected');
  });

  it('trains the matching discipline', () => {
    const s = ok(start(), act('swimming', 8, 60));
    expect(s.training.endurance).toBeGreaterThanOrEqual(60);
    expect(s.training.athletics).toBe(0);
    expect([59, 60, 180, 900, 5000].map(disciplineLevel)).toEqual([0, 1, 2, 5, 5]);
    expect(gameAssist(s, 'swimming')).toBe(0.05);
    expect(gameAssist(s, 'archery')).toBe(0);
  });
});

describe('evening games', () => {
  it('needs 5 000 steps; sport and stretching each add one', () => {
    let s = ok(start(), act('strength', 8, 60));
    expect(gamesLeft(s, D)).toBe(0);
    expect(error(s, { type: 'draw_games' })).toBe('no_games_left');
    s = ok(s, walk());
    expect(gamesLeft(s, D)).toBe(2);
    expect(gamesLeft(fullDay(start()), D)).toBe(3);
  });

  it('keeps the offer until a game is chosen, and allows 3 attempts', () => {
    let s = ok(fullDay(start()), { type: 'draw_games' });
    const offer = s.days[D]!.offer!;
    expect(new Set(offer).size).toBe(3);
    expect(ok(s, { type: 'draw_games' }).days[D]!.offer).toEqual(offer);
    expect(error(s, { type: 'choose_game', game: 'archery' })).toBe('not_available');
    s = ok(s, { type: 'choose_game', game: offer[0]! });
    expect(error(s, { type: 'finish_game' })).toBe('not_available');
    const silver = s.medals.silver;
    for (const score of [30, 85, 50]) {
      s = ok(s, { type: 'start_attempt' });
      s = ok(s, { type: 'end_attempt', score });
    }
    expect(error(s, { type: 'start_attempt' })).toBe('no_attempts_left');
    expect(error(s, { type: 'end_attempt', score: 400 })).toBe('invalid');
    s = ok(s, { type: 'finish_game' });
    expect(s.medals.silver).toBe(silver + 2);
    expect(s.days[D]!.played).toEqual([{ game: offer[0], score: 85, silver: 2 }]);
    expect(gamesLeft(s, D)).toBe(2);
  });

  it('never gives gold', () => {
    let s = ok(fullDay(start()), { type: 'draw_games' });
    s = ok(s, { type: 'choose_game', game: s.days[D]!.offer![0]! });
    s = ok(ok(s, { type: 'start_attempt' }), { type: 'end_attempt', score: 100 });
    expect(ok(s, { type: 'finish_game' }).medals.gold).toBe(s.medals.gold);
  });

  it('offers recovery on a rest day, to regular players only, once', () => {
    let s = start();
    for (let i = 0; i < 3; i++) s = fullDay(s, addDays(D, i));
    const rest = addDays(D, 3);
    expect(canRecover(s, rest)).toBe(true);
    expect(canRecover(fullDay(start()), addDays(D, 1))).toBe(false);
    expect(canRecover(ok(s, walk(), rest), rest)).toBe(false);
    const after = ok(s, { type: 'recover' }, rest);
    expect(after.medals.silver).toBe(s.medals.silver + 1);
    expect(error(after, { type: 'recover' }, rest)).toBe('not_available');
  });
});

describe('the village', () => {
  it('starts by building the lodgings with the welcome bronze', () => {
    const r = attempt(start(), { type: 'upgrade_site', site: 'lodgings' });
    expect(r.ok && r.state.medals.bronze).toBe(0);
    expect(r.ok && r.state.delegations).toHaveLength(2);
    expect(r.ok && r.events.map((e: AthletesEvent) => e.type)).toEqual([
      'site_built',
      'delegation_arrived',
    ]);
  });

  it('opens parcels with silver, then builds with bronze', () => {
    const s = ok(rich(), { type: 'unlock_site', site: 'track' });
    expect(s.medals.silver).toBe(9_999 - 6);
    const built = ok(s, { type: 'upgrade_site', site: 'track' });
    expect(built.sites.track).toBe(1);
    expect(built.medals.bronze).toBe(99_999 - 150);
    expect(error(built, { type: 'upgrade_site', site: 'track' })).toBe('locked');
    expect(error(rich(), { type: 'upgrade_site', site: 'gym' })).toBe('locked');
    expect(error(rich(), { type: 'unlock_site', site: 'pool' })).toBe('locked');
    expect(error(start(), { type: 'unlock_site', site: 'track' })).toBe('insufficient_medals');
  });

  it('pays monuments in gold and unlocks the game of a site', () => {
    let s = rich({ stage: 3 });
    s = ok(ok(s, { type: 'unlock_site', site: 'flags' }), { type: 'upgrade_site', site: 'flags' });
    expect(s.medals.gold).toBe(999 - 15);
    expect(error(s, { type: 'upgrade_site', site: 'flags' })).toBe('max_level');
    s = ok(ok(s, { type: 'unlock_site', site: 'range' }), { type: 'upgrade_site', site: 'range' });
    const offers = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const r = applyAthletes(
        fullDay(s),
        { type: 'draw_games' },
        { today: D, rand: seededRandom(seed) },
      );
      if (r.ok) r.state.days[D]!.offer!.forEach((g) => offers.add(g));
    }
    expect(offers).toContain('archery');
  });

  it('welcomes a delegation per full day while there is room', () => {
    let s = ok(start(), { type: 'upgrade_site', site: 'lodgings' });
    for (let i = 0; i < 4; i++) s = fullDay(s, addDays(D, i));
    expect(s.delegations).toHaveLength(3);
    expect(s.delegations[0]).toBe('FR');
    expect(new Set(s.delegations).size).toBe(3);
  });

  it('moves to the next stage by itself; spending gold does not set it back', () => {
    const s = rich({
      goldEarned: 12,
      delegations: ['FR', 'JP', 'KE'],
      sites: { lodgings: 1, track: 1, gym: 1, restaurant: 1 },
    });
    expect(stageProgress(s).filter((p) => !p.done)).toHaveLength(1);
    const r = attempt(fullDay(s), { type: 'tick' });
    expect(r.ok && r.state.stage).toBe(2);
  });

  it('chooses a country once', () => {
    expect(error(start(), { type: 'choose_country', code: 'JP' })).toBe('not_available');
    expect(error(createAthletesState(), { type: 'choose_country', code: 'XX' })).toBe('invalid');
  });

  it('never mutates the previous state', () => {
    const s = rich();
    const copy = JSON.stringify(s);
    fullDay(ok(s, { type: 'unlock_site', site: 'track' }));
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('catalog', () => {
  it('is consistent', () => {
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    expect(COUNTRIES.length).toBeGreaterThanOrEqual(50);
    expect(SITES).toHaveLength(13);
    expect(SITES.map((s) => s.game).filter(Boolean)).toHaveLength(5);
    expect(MINI_GAMES).toHaveLength(6);
    expect(flagEmoji('FR')).toBe('🇫🇷');
  });
  it('revives saves', () => {
    expect(reviveAthletes(JSON.parse(JSON.stringify(start())))).toEqual(start());
    expect(reviveAthletes({ version: 9 })).toBeNull();
  });
});
