import type { DrawOp } from '@/render/draw';

import { FIELD_W, disc, rect, runner, seg } from './types';
import type { MiniGame } from './types';

const HURDLES = 12;
const RUNNER_X = 90;
const GROUND = 330;
const JUMP_TIME = 0.55;
const JUMP_H = 74;

interface State {
  t: number;
  x: number;
  hurdles: { x: number; state: 'ahead' | 'cleared' | 'hit' }[];
  /** Seconds since take-off, or null on the ground. */
  jump: number | null;
  stumble: number;
  assist: number;
}

const speedAt = (s: State) =>
  (190 + 11 * s.hurdles.filter((h) => h.state !== 'ahead').length) * (s.stumble > 0 ? 0.6 : 1);

/** Tap to jump each hurdle; the race gets faster. */
export const hurdles: MiniGame<State> = {
  background: '#BFDDE8',
  init: ({ rand, assist }) => {
    let x = 520;
    const list: State['hurdles'] = [];
    for (let i = 0; i < HURDLES; i++) {
      list.push({ x, state: 'ahead' });
      x += 270 + i * 9 + rand() * 130;
    }
    return { t: 0, x: 0, hurdles: list, jump: null, stumble: 0, assist };
  },
  update: (s, dt) => {
    s.t += dt;
    s.stumble = Math.max(0, s.stumble - dt);
    s.x += speedAt(s) * dt;
    if (s.jump !== null) {
      s.jump += dt;
      if (s.jump >= JUMP_TIME) s.jump = null;
    }
    const height = s.jump === null ? 0 : Math.sin((Math.PI * s.jump) / JUMP_TIME) * JUMP_H;
    for (const h of s.hurdles) {
      if (h.state !== 'ahead' || h.x - s.x > RUNNER_X) continue;
      const ok = height > 30 * (1 - s.assist * 2);
      h.state = ok ? 'cleared' : 'hit';
      if (!ok) s.stumble = 0.5;
    }
  },
  input: (s, { kind }) => {
    if (kind === 'down' && s.jump === null) s.jump = 0;
  },
  draw: (s) => {
    const ops: DrawOp[] = [];
    for (let i = 0; i < 6; i++) {
      const x = ((((i * 90 - s.x * 0.3) % 540) + 540) % 540) - 90;
      ops.push(rect(x, 190, 86, 80, i % 2 ? '#C9C5BA' : '#BDB8AB'));
      for (let k = 0; k < 8; k++) {
        ops.push(
          disc(
            x + 10 + (k % 4) * 21,
            208 + Math.floor(k / 4) * 26,
            6,
            ['#C0504A', '#4F7FB0', '#E2B93B', '#5E9448'][(i + k) % 4] as string,
          ),
        );
      }
    }
    ops.push(rect(0, 270, FIELD_W, 110, '#B9604A'), rect(0, 380, FIELD_W, 140, '#8DB667'));
    ops.push(seg(0, 272, FIELD_W, 272, '#F4F1E8', 3), seg(0, 378, FIELD_W, 378, '#F4F1E8', 3));
    for (const h of s.hurdles) {
      const x = h.x - s.x;
      if (x < -40 || x > FIELD_W + 40) continue;
      if (h.state === 'hit') ops.push(seg(x, GROUND, x + 34, GROUND - 6, '#C0504A', 6));
      else {
        ops.push(
          seg(x - 6, GROUND, x - 6, GROUND - 36, '#7C8791', 4),
          seg(x + 8, GROUND + 10, x + 8, GROUND - 26, '#7C8791', 4),
          seg(x - 8, GROUND - 38, x + 10, GROUND - 26, '#F4F1E8', 9),
          seg(x - 2, GROUND - 34, x + 4, GROUND - 30, '#C0504A', 9),
        );
      }
    }
    const height = s.jump === null ? 0 : Math.sin((Math.PI * s.jump) / JUMP_TIME) * JUMP_H;
    ops.push(disc(RUNNER_X, GROUND + 4, 18 - height * 0.1, '#00000030', undefined, 5));
    ops.push(
      ...runner(
        RUNNER_X,
        GROUND - height,
        s.x * 0.07,
        s.stumble > 0 ? '#C0504A' : '#3C5E9E',
        s.jump === null ? 0 : 1,
      ),
    );
    return ops;
  },
  hud: (s) => ({
    value: s.hurdles.filter((h) => h.state === 'cleared').length,
    unit: 'hurdles',
    hint: s.t < 3 ? 'hurdles_tap' : undefined,
  }),
  isOver: (s) => s.hurdles.every((h) => h.state !== 'ahead'),
  score: (s) => (s.hurdles.filter((h) => h.state === 'cleared').length * 100) / HURDLES,
};
