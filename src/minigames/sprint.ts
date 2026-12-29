import type { DrawOp } from '@/render/draw';

import { band, FIELD_W, clamp, disc, rect, runner, seg } from './types';
import type { MiniGame } from './types';

const DISTANCE = 100;
const TOP_SPEED = 11.5;
const RING_X = FIELD_W / 2;
const RING_Y = 415;

interface State {
  /** Seconds before the gun; negative once the race is on. */
  countdown: number;
  falseStarts: number;
  falseFlash: number;
  time: number;
  meters: number;
  speed: number;
  /** Position in the current beat, 0 → 1. */
  beat: number;
  tapped: boolean;
  quality: number;
  assist: number;
  rand: () => number;
  stride: number;
}

/** Seconds between two steps: the rhythm gets faster during the race. */
const period = (meters: number) => 0.62 - 0.2 * Math.min(1, meters / DISTANCE);

/** Tap when the circles meet. Tapping before the gun is a false start. */
export const sprint: MiniGame<State> = {
  background: '#BFDDE8',
  init: ({ rand, assist }) => ({
    countdown: 1.6 + rand() * 1.6,
    falseStarts: 0,
    falseFlash: 0,
    time: 0,
    meters: 0,
    speed: 0,
    beat: 0,
    tapped: false,
    quality: 0,
    assist,
    rand,
    stride: 0,
  }),
  update: (s, dt) => {
    s.falseFlash = Math.max(0, s.falseFlash - dt);
    if (s.countdown > 0) {
      s.countdown -= dt;
      return;
    }
    if (s.meters >= DISTANCE) return;
    s.time += dt;
    s.beat += dt / period(s.meters);
    if (s.beat >= 1) {
      if (!s.tapped) s.speed *= 0.86;
      s.beat -= 1;
      s.tapped = false;
    }
    s.speed = Math.max(2.2, s.speed - 1.1 * dt);
    s.meters = Math.min(DISTANCE, s.meters + s.speed * dt);
    s.stride += s.speed * dt * 2.4;
  },
  input: (s, { kind }) => {
    if (kind !== 'down') return;
    if (s.countdown > 0) {
      if (s.falseStarts >= 2) return; // no endless restarts for a nervous thumb
      s.falseStarts += 1;
      s.falseFlash = 1;
      s.countdown = 1.4 + s.rand() * 1.4;
      return;
    }
    if (s.tapped || s.meters >= DISTANCE) return;
    s.tapped = true;
    // the circles meet at 0.75 of the beat
    const window = 0.22 * (1 + s.assist);
    s.quality = clamp(1 - Math.abs(s.beat - 0.75) / window, 0, 1);
    s.speed = Math.min(TOP_SPEED, s.speed + (s.quality > 0 ? 0.7 + 2 * s.quality : -0.8));
  },
  draw: (s) => {
    const ops: DrawOp[] = [band(90, 70, '#8DB667'), band(160, 150, '#B9604A')];
    for (let i = 0; i < 9; i++) {
      const x = ((((i * 60 - s.meters * 26) % 540) + 540) % 540) - 60;
      ops.push(
        rect(x + 22, 70, 5, 26, '#7A5536'),
        disc(x + 24, 56, 21, i % 2 ? '#5E9448' : '#6BA353'),
      );
    }
    for (const y of [160, 210, 260, 310]) ops.push(seg(0, y, FIELD_W, y, '#F4F1E8', 3));
    for (let m = 0; m <= DISTANCE; m += 10) {
      const x = 110 + (m - s.meters) * 26;
      if (x > -10 && x < FIELD_W + 10) {
        ops.push(
          seg(x, 160, x, 310, m === DISTANCE || m === 0 ? '#F4F1E8' : '#FFFFFF50', m % 100 ? 2 : 7),
        );
      }
    }
    ops.push(...runner(110, 262, s.stride, '#3C5E9E'));
    ops.push(
      band(312, 900, '#EFE6D2'),
      rect(30, 336, 300, 10, '#D9D0BC'),
      rect(30, 336, 3 * s.meters, 10, '#497748'),
    );
    if (s.countdown <= 0) {
      const r = 34 + (52 * Math.abs(0.75 - s.beat)) / 0.75;
      ops.push(
        disc(
          RING_X,
          RING_Y,
          34,
          s.tapped
            ? s.quality > 0.6
              ? '#8FC47A'
              : s.quality > 0
                ? '#E2B93B'
                : '#D88A7A'
            : '#F4F1E8',
          '#497748',
        ),
        disc(RING_X, RING_Y, r, '#00000000', '#B8683F'),
      );
    } else {
      ops.push(disc(RING_X, RING_Y, 34, s.falseFlash > 0 ? '#D88A7A' : '#E2B93B', '#B8683F'));
    }
    return ops;
  },
  hud: (s) => ({
    value: Math.floor(s.meters),
    unit: 'meters',
    hint:
      s.countdown > 0
        ? s.falseFlash > 0
          ? 'sprint_false_start'
          : 'sprint_ready'
        : s.meters < 20
          ? 'sprint_tap'
          : undefined,
  }),
  isOver: (s) => s.meters >= DISTANCE,
  // 11 s or better is perfect, 21 s or more is worth nothing
  score: (s) =>
    s.meters < DISTANCE ? 0 : clamp(100 - (s.time - 11) * 10 - s.falseStarts * 10, 0, 100),
};
