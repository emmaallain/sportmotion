import type { DrawOp } from '@/render/draw';

import { FIELD_W, clamp, disc, rect, seg } from './types';
import type { MiniGame } from './types';

const DISTANCE = 50;
/** Ideal time between two strokes. */
const TEMPO = 0.55;
const BREATH_ZONE = 330;

interface State {
  time: number;
  meters: number;
  speed: number;
  next: 'left' | 'right';
  since: number;
  /** 1 → 0: out of breath slows the swimmer down. */
  air: number;
  assist: number;
  arm: number;
  splash: number;
}

/** Alternate left and right strokes in rhythm, and tap the water ahead to breathe. */
export const swimming: MiniGame<State> = {
  background: '#6FB3D6',
  init: ({ assist }) => ({
    time: 0,
    meters: 0,
    speed: 0.8,
    next: 'left',
    since: TEMPO,
    air: 1,
    assist,
    arm: 0,
    splash: 0,
  }),
  update: (s, dt) => {
    if (s.meters >= DISTANCE) return;
    s.time += dt;
    s.since += dt;
    s.air = Math.max(0, s.air - dt / (6.5 * (1 + s.assist)));
    s.splash = Math.max(0, s.splash - dt);
    s.speed = Math.max(0.5, s.speed - 0.85 * dt);
    s.meters = Math.min(DISTANCE, s.meters + s.speed * (s.air > 0 ? 1 : 0.45) * dt);
  },
  input: (s, { kind, x, y }) => {
    if (kind !== 'down' || s.meters >= DISTANCE) return;
    if (y < BREATH_ZONE) {
      // breathing breaks the glide a little: not at every stroke
      s.air = 1;
      s.speed *= 0.93;
      return;
    }
    const side = x < FIELD_W / 2 ? 'left' : 'right';
    if (side !== s.next) {
      s.speed *= 0.8;
      return;
    }
    const off = Math.abs(s.since - TEMPO);
    const quality = clamp(1 - off / (0.28 * (1 + s.assist)), 0, 1);
    s.speed = Math.min(3.1, s.speed + 0.15 + 0.6 * quality);
    s.next = side === 'left' ? 'right' : 'left';
    s.arm = side === 'left' ? -1 : 1;
    s.since = 0;
    s.splash = 0.3;
  },
  draw: (s) => {
    const ops: DrawOp[] = [];
    for (const x of [90, 270]) {
      for (let i = -1; i < 9; i++) {
        const y = i * 40 + ((s.meters * 40) % 40);
        if (y < 330) ops.push(disc(x, y, 6, i % 2 ? '#C0504A' : '#F4F1E8'));
      }
    }
    for (let i = 0; i < 6; i++) {
      const y = (i * 60 + s.meters * 40) % 340;
      ops.push(seg(120 + ((i * 37) % 90), y, 160 + ((i * 37) % 90), y, '#FFFFFF45', 3));
    }
    const wall = 200 - (DISTANCE - s.meters) * 40;
    if (wall > -30) ops.push(rect(0, wall - 90, FIELD_W, 40, '#DDD6C4', '#A9A79E'));
    // swimmer seen from above
    const reach = Math.max(0, 1 - s.since / 0.4);
    const skin = '#A8714A';
    ops.push(
      seg(172, 235, 172 + Math.sin(s.time * 14) * 4, 275, skin, 8),
      seg(188, 235, 188 - Math.sin(s.time * 14) * 4, 275, skin, 8),
      seg(180, 190, 180, 236, '#C0504A', 26),
      seg(166, 192, 148, s.arm < 0 ? 192 - 50 * reach : 216, skin, 8),
      seg(194, 192, 212, s.arm > 0 ? 192 - 50 * reach : 216, skin, 8),
      disc(180, 168, 13, '#E2B93B', '#B58F22'),
    );
    if (s.splash > 0) ops.push(disc(180 + s.arm * 42, 150, 10, '#FFFFFF90'));
    ops.push(rect(0, BREATH_ZONE, FIELD_W, 190, '#EFE6D2'));
    ops.push(
      rect(20, 296, 320, 16, '#FFFFFF80'),
      rect(20, 296, 320 * s.air, 16, s.air > 0.3 ? '#A5D3E8' : '#C0504A'),
    );
    ops.push(
      rect(30, 346, 300, 10, '#D9D0BC'),
      rect(30, 346, (300 * s.meters) / DISTANCE, 10, '#497748'),
    );
    const due = s.since >= TEMPO - 0.12;
    for (const [side, x] of [
      ['left', 100],
      ['right', 260],
    ] as const) {
      const on = s.next === side;
      ops.push(
        disc(
          x,
          438,
          on && due ? 58 : 50,
          on ? (due ? '#8FC47A' : '#CFE3C2') : '#E2D9C4',
          '#497748',
        ),
      );
      ops.push(seg(x - 14, 438, x + 14, 438, '#2E3A2C', 5));
      const k = side === 'left' ? -1 : 1;
      ops.push(
        seg(x + 14 * k, 438, x + 4 * k, 428, '#2E3A2C', 5),
        seg(x + 14 * k, 438, x + 4 * k, 448, '#2E3A2C', 5),
      );
    }
    return ops;
  },
  hud: (s) => ({
    value: Math.floor(s.meters),
    unit: 'meters',
    hint:
      s.air < 0.3
        ? 'swim_breathe'
        : s.meters < 10
          ? s.next === 'left'
            ? 'swim_left'
            : 'swim_right'
          : undefined,
  }),
  isOver: (s) => s.meters >= DISTANCE,
  score: (s) => (s.meters < DISTANCE ? 0 : clamp(100 - (s.time - 22) * 3.4, 0, 100)),
};
