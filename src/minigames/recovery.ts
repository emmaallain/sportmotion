import type { DrawOp } from '@/render/draw';

import { FIELD_W, disc } from './types';
import type { MiniGame } from './types';

const INHALE = 4;
const EXHALE = 6;
const CYCLE = INHALE + EXHALE;
const CYCLES = 6;

interface State {
  t: number;
}

/** One minute of guided breathing. Nothing to win or lose: following it is enough. */
export const recovery: MiniGame<State> = {
  background: '#DDE8DA',
  init: () => ({ t: 0 }),
  update: (s, dt) => {
    s.t += dt;
  },
  input: () => undefined,
  draw: (s) => {
    const c = s.t % CYCLE;
    const k = c < INHALE ? c / INHALE : 1 - (c - INHALE) / EXHALE;
    const eased = 0.5 - Math.cos(Math.PI * k) / 2;
    const r = 52 + 78 * eased;
    const ops: DrawOp[] = [
      disc(FIELD_W / 2, 250, r + 26, '#7FB09B30'),
      disc(FIELD_W / 2, 250, r + 12, '#7FB09B50'),
      disc(FIELD_W / 2, 250, r, '#7FB09B', '#5C8F79'),
    ];
    for (let i = 0; i < CYCLES; i++) {
      ops.push(disc(130 + i * 20, 450, 6, i < Math.floor(s.t / CYCLE) ? '#497748' : '#FFFFFF'));
    }
    return ops;
  },
  hud: (s) => ({
    value: Math.min(CYCLES, Math.floor(s.t / CYCLE)),
    unit: 'breaths',
    timeLeft: Math.max(0, CYCLES * CYCLE - s.t),
    hint: s.t % CYCLE < INHALE ? 'breathe_in' : 'breathe_out',
  }),
  isOver: (s) => s.t >= CYCLES * CYCLE,
  score: () => 100,
};
