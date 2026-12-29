import type { DrawOp } from '@/render/draw';

/** Every mini-game is drawn in this space and scaled to the screen. */
export const FIELD_W = 360;
export const FIELD_H = 520;

export type GameInput = { kind: 'down' | 'move' | 'up'; x: number; y: number };

export interface GameSetup {
  rand: () => number;
  /** 0 … 0.25: how much the player's real training helps. */
  assist: number;
  /** 1 … 3: level of the site, for more varied courses. */
  level: number;
}

export type Hint =
  | 'swipe_up'
  | 'golf_pull'
  | 'golf_wait'
  | 'sprint_ready'
  | 'sprint_false_start'
  | 'sprint_tap'
  | 'archery_tap'
  | 'swim_left'
  | 'swim_right'
  | 'swim_breathe'
  | 'hurdles_tap'
  | 'breathe_in'
  | 'breathe_out';

export interface Hud {
  /** Main figure: baskets, strokes, metres, points… */
  value: number;
  unit: 'baskets' | 'strokes' | 'meters' | 'points' | 'hurdles' | 'breaths';
  /** Seconds left, when the attempt is timed. */
  timeLeft?: number;
  hint?: Hint;
}

/**
 * A mini-game is a small pure simulation: the screen feeds it time and touches and draws what
 * it returns. States are plain objects owned by the running attempt and updated in place.
 */
export interface MiniGame<S = unknown> {
  background: string;
  init: (setup: GameSetup) => S;
  /** Advances by `dt` seconds (at most 1/30 s per call). */
  update: (state: S, dt: number) => void;
  input: (state: S, input: GameInput) => void;
  draw: (state: S) => DrawOp[];
  hud: (state: S) => Hud;
  isOver: (state: S) => boolean;
  /** 0 – 100. 40 earns one silver medal, 80 earns two. */
  score: (state: S) => number;
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Flat drawing helpers. */
export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
): DrawOp => ({
  k: 'poly',
  pts: [x, y, x + w, y, x + w, y + h, x, y + h],
  fill,
  stroke,
});
/** Full-width band running past the edges of the field, whatever the shape of the screen. */
export const band = (y: number, h: number, fill: string): DrawOp => rect(-900, y, 2160, h, fill);
export const disc = (
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke?: string,
  ry = r,
): DrawOp => ({
  k: 'ellipse',
  cx,
  cy,
  rx: r,
  ry,
  fill,
  stroke,
});
export const seg = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  w: number,
): DrawOp => ({
  k: 'line',
  x0,
  y0,
  x1,
  y1,
  color,
  w,
});

/** Side view of a running athlete; `phase` drives the stride, `pose` 1 is a jump. */
export function runner(x: number, y: number, phase: number, color: string, pose = 0): DrawOp[] {
  const s = Math.sin(phase) * (1 - pose);
  const front = pose ? 20 : 15 * s;
  const back = pose ? -18 : -15 * s;
  const skin = '#A8714A';
  return [
    seg(x, y - 30, x + back * 0.6, y - 16, '#3A3F44', 7),
    seg(
      x + back * 0.6,
      y - 16,
      x + back - 4,
      y - (pose ? 18 : 2 + 8 * Math.max(0, -s)),
      '#3A3F44',
      6,
    ),
    seg(x, y - 30, x + front * 0.7, y - 18, '#4A5057', 7),
    seg(x + front * 0.7, y - 18, x + front, y - (pose ? 16 : 2 + 8 * Math.max(0, s)), '#4A5057', 6),
    seg(x + 4, y - 54, x - 12 * s - 2, y - 40, skin, 5),
    seg(x, y - 30, x + 5, y - 56, color, 13),
    seg(x + 4, y - 54, x + 14 * s + 4, y - 40, skin, 5),
    disc(x + 8, y - 68, 8, skin),
    disc(x + 6, y - 72, 7, '#3B2A20', undefined, 5),
  ];
}
