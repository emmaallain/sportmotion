import { MINI_GAMES } from '@/game/athletes';
import { seededRandom } from '@/game/economy';

import { GAMES } from '../index';
import { play } from './bots';

const SEEDS = [1, 2, 3, 4, 5, 6];
const average = (
  id: (typeof MINI_GAMES)[number],
  skill: number | null,
  assist = 0,
  seeds = SEEDS,
) => seeds.reduce((sum, seed) => sum + play(id, skill, seed, assist, 3).score, 0) / seeds.length;

describe.each(MINI_GAMES)('%s', (id) => {
  it('rewards a skilled player with two medals', () => {
    expect(average(id, 0.05)).toBeGreaterThanOrEqual(80);
  });
  it('gives a clumsy player a lower but fair score', () => {
    const clumsy = average(id, 0.9);
    expect(clumsy).toBeLessThan(average(id, 0.05));
    expect(clumsy).toBeGreaterThan(5);
  });
  it('gives nothing without playing', () => {
    expect(play(id, null, 1).score).toBeLessThan(40);
  });
  it('keeps an attempt short', () => {
    expect(play(id, 0.3, 2).over).toBe(true);
    expect(play(id, 0.3, 2).time).toBeLessThan(70);
  });
  it('is a little easier with real training', () => {
    const many = Array.from({ length: 24 }, (_, i) => i + 1);
    expect(average(id, 0.7, 0.25, many)).toBeGreaterThanOrEqual(average(id, 0.7, 0, many));
  });
  it('always draws finite shapes', () => {
    const game = GAMES[id];
    const state = game.init({ rand: seededRandom(4), assist: 0.1, level: 3 });
    for (let i = 0; i < 300; i++) {
      if (i % 40 === 0) game.input(state, { kind: 'down', x: 180, y: 420 });
      if (i % 40 === 5) game.input(state, { kind: 'move', x: 170, y: 340 });
      if (i % 40 === 8) game.input(state, { kind: 'up', x: 170, y: 300 });
      game.update(state, 1 / 30);
      expect(JSON.stringify(game.draw(state))).not.toMatch(/null/);
    }
    expect(game.hud(state).value).toBeGreaterThanOrEqual(0);
  });
});

it('recovery is one minute long and cannot be failed', () => {
  const { score, time } = play('recovery', null, 1);
  expect(score).toBe(100);
  expect(Math.round(time)).toBe(60);
});
