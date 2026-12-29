import { seededRandom } from '@/game/economy';

import { GAMES } from '../index';
import type { PlayableId } from '../index';
import { COURSES } from '../minigolf';
import type { GameInput } from '../types';

type Bot = (
  s: any,
  tap: (x?: number, y?: number, kind?: GameInput['kind']) => void,
  skill: Skill,
) => void;
export interface Skill {
  /** 0 = perfect, 1 = very sloppy. */
  error: number;
  rand: () => number;
}

const noise = ({ error, rand }: Skill, size: number) => (rand() * 2 - 1) * error * size;

/** Tries many shots in the simulation and keeps the best (what a careful player does by eye). */
function planGolf(s: any): { x: number; y: number } {
  const game = GAMES.minigolf as any;
  let best = { x: 0, y: -60, d: Infinity };
  for (let a = 0; a < 72; a++) {
    for (const power of [35, 55, 75, 95, 118]) {
      const angle = (a / 72) * Math.PI * 2;
      // always aims at the regular hole, whatever help the player has
      const trial = { ...s, assist: 0, strokes: 0, from: null, pull: null };
      const pull = { x: Math.cos(angle) * power, y: Math.sin(angle) * power };
      game.input(trial, { kind: 'down', x: 0, y: 0 });
      game.input(trial, { kind: 'up', x: -pull.x, y: -pull.y });
      for (let i = 0; i < 240 && !trial.holed && (trial.vx || trial.vy); i++)
        game.update(trial, 1 / 30);
      const d = trial.holed
        ? -1
        : Math.hypot(trial.x - s.course.hole[0], trial.y - s.course.hole[1]);
      if (d < best.d) best = { ...pull, d };
    }
  }
  return best;
}

export const BOTS: Record<PlayableId, Bot> = {
  basketball: (s, tap, skill) => {
    if (s.ball) return;
    const lead = s.baskets >= 3 ? Math.sin(s.hoopPhase + 1.47 * (0.8 + s.baskets * 0.06)) * 95 : 0;
    const dx = 180 + lead - s.spawnX + noise(skill, 60);
    tap(180, 440, 'down');
    tap(180 + dx / 2, 295, 'up');
  },
  minigolf: (s, tap, skill) => {
    if (s.vx || s.vy) return;
    const p = planGolf(s);
    const k = 1 + noise(skill, 0.5);
    tap(200, 200, 'down');
    tap(200 - p.x * k + noise(skill, 30), 200 - p.y * k, 'up');
  },
  sprint: (s, tap, skill) => {
    if (s.countdown > 0 || s.tapped) return;
    s.bot ??= noise(skill, 0.3);
    if (s.beat >= 0.74 + s.bot) {
      tap();
      s.bot = undefined;
    }
  },
  archery: (s, tap, skill) => {
    if (s.flying || s.pause > 0) return;
    const at = (t: number, calm = 1 - s.assist, v = 1 + s.arrows.length * 0.12) => [
      180 + (Math.sin(t * 1.7 * v + s.phase) * 70 + Math.sin(t * 4.3) * 8) * calm + s.wind * 7,
      210 + (Math.cos(t * 1.25 * v + s.phase * 2) * 60 + Math.cos(t * 5.1) * 7) * calm,
    ];
    const [x, y] = at(s.t - noise(skill, 0.25)) as [number, number];
    if (Math.hypot(x - 180, y - 210) < 22) tap();
  },
  swimming: (s, tap, skill) => {
    if (s.air < 0.2) return tap(180, 200);
    s.bot ??= noise(skill, 0.35);
    if (s.since >= 0.55 + s.bot) {
      tap(s.next === 'left' ? 90 : 270, 440);
      s.bot = undefined;
    }
  },
  hurdles: (s, tap, skill) => {
    const next = s.hurdles.find((h: any) => h.state === 'ahead');
    s.bot ??= noise(skill, 75);
    if (next && next.x - s.x - 90 < 55 + s.bot && s.jump === null) {
      tap();
      s.bot = undefined;
    }
  },
  recovery: () => undefined,
};

export function play(id: PlayableId, skill: number | null, seed: number, assist = 0, level = 1) {
  const game = GAMES[id];
  const rand = seededRandom(seed);
  const state = game.init({ rand, assist, level });
  let t = 0;
  while (!game.isOver(state) && t < 180) {
    if (skill !== null) {
      BOTS[id](state, (x = 180, y = 400, kind = 'down') => game.input(state, { kind, x, y }), {
        error: skill,
        rand,
      });
    }
    game.update(state, 1 / 60);
    t += 1 / 60;
  }
  return { score: game.score(state), time: t, over: game.isOver(state), state };
}

export const courseCount = COURSES.length;
