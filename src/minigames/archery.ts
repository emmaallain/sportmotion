import type { DrawOp } from '@/render/draw';

import { FIELD_W, clamp, disc, rect, seg } from './types';
import type { MiniGame } from './types';

const ARROWS = 5;
const CX = FIELD_W / 2;
const CY = 210;
const RING = 11;
const FLIGHT = 0.35;

interface State {
  t: number;
  rand: () => number;
  assist: number;
  phase: number;
  wind: number;
  arrows: { x: number; y: number; points: number }[];
  flying: { x: number; y: number; left: number } | null;
  pause: number;
}

const newWind = (rand: () => number, shot: number) =>
  Math.round((rand() * 2 - 1) * (2 + shot)) as number;
/** Sideways drift of the arrow for a wind of `w`. */
const drift = (w: number) => w * 7;

function aim(s: State) {
  const calm = 1 - s.assist;
  const speed = 1 + s.arrows.length * 0.12;
  return {
    x: CX + (Math.sin(s.t * 1.7 * speed + s.phase) * 70 + Math.sin(s.t * 4.3) * 8) * calm,
    y: CY + (Math.cos(s.t * 1.25 * speed + s.phase * 2) * 60 + Math.cos(s.t * 5.1) * 7) * calm,
  };
}

/** 10 points at the centre, one less per ring. */
export const ringPoints = (d: number): number => (d > RING * 10 ? 0 : 10 - Math.floor(d / RING));

/** The sight drifts; tap to release, allowing for the wind. */
export const archery: MiniGame<State> = {
  background: '#BFDDE8',
  init: ({ rand, assist }) => ({
    t: 0,
    rand,
    assist,
    phase: rand() * 6,
    wind: newWind(rand, 0),
    arrows: [],
    flying: null,
    pause: 0,
  }),
  update: (s, dt) => {
    s.t += dt;
    s.pause = Math.max(0, s.pause - dt);
    if (!s.flying) return;
    s.flying.left -= dt;
    if (s.flying.left > 0) return;
    const { x, y } = s.flying;
    s.arrows.push({ x, y, points: clamp(ringPoints(Math.hypot(x - CX, y - CY)), 0, 10) });
    s.flying = null;
    s.pause = 0.5;
    s.wind = newWind(s.rand, s.arrows.length);
  },
  input: (s, { kind }) => {
    if (kind !== 'down' || s.flying || s.pause > 0 || s.arrows.length >= ARROWS) return;
    const { x, y } = aim(s);
    s.flying = { x: x + drift(s.wind), y, left: FLIGHT };
  },
  draw: (s) => {
    const ops: DrawOp[] = [
      rect(0, 300, FIELD_W, 220, '#8DB667'),
      seg(CX - 60, 380, CX, 200, '#8B5E3A', 9),
      seg(CX + 60, 380, CX, 200, '#8B5E3A', 9),
    ];
    const colors = [
      '#F4F1E8',
      '#F4F1E8',
      '#3A3F44',
      '#3A3F44',
      '#4F7FB0',
      '#4F7FB0',
      '#C0504A',
      '#C0504A',
      '#E2B93B',
      '#E2B93B',
    ];
    colors.forEach((c, i) => ops.push(disc(CX, CY, RING * (10 - i), c, '#00000040')));
    for (const a of s.arrows) ops.push(disc(a.x, a.y, 4, '#2E3A2C', '#FFFFFF'));
    if (s.flying) {
      const k = s.flying.left / FLIGHT;
      ops.push(
        seg(
          s.flying.x,
          s.flying.y + 260 * k,
          s.flying.x,
          s.flying.y + 260 * k + 14 + 50 * k,
          '#5E3E2B',
          2 + 5 * k,
        ),
      );
    } else if (s.arrows.length < ARROWS) {
      const { x, y } = aim(s);
      ops.push(
        disc(x, y, 16, '#00000000', '#1F2A1E'),
        seg(x - 24, y, x - 8, y, '#1F2A1E', 2.5),
        seg(x + 8, y, x + 24, y, '#1F2A1E', 2.5),
        seg(x, y - 24, x, y - 8, '#1F2A1E', 2.5),
        seg(x, y + 8, x, y + 24, '#1F2A1E', 2.5),
      );
    }
    // wind sock: one arrowhead per unit of wind
    const dir = Math.sign(s.wind);
    ops.push(rect(CX - 80, 34, 160, 40, '#FFFCF5E0', '#D9D0BC'));
    if (dir === 0) ops.push(disc(CX, 54, 5, '#566251'));
    for (let i = 0; i < Math.abs(s.wind); i++) {
      const x = CX + dir * (i * 22 - (Math.abs(s.wind) - 1) * 11);
      ops.push({
        k: 'poly',
        pts: [x - 7 * dir, 44, x + 9 * dir, 54, x - 7 * dir, 64],
        fill: '#4F7FB0',
      });
    }
    for (let i = 0; i < ARROWS; i++) {
      ops.push(disc(130 + i * 25, 440, 8, i < ARROWS - s.arrows.length ? '#5E3E2B' : '#FFFFFF60'));
    }
    return ops;
  },
  hud: (s) => ({
    value: s.arrows.reduce((sum, a) => sum + a.points, 0),
    unit: 'points',
    hint: s.arrows.length === 0 ? 'archery_tap' : undefined,
  }),
  isOver: (s) => s.arrows.length >= ARROWS && s.pause <= 0,
  score: (s) => clamp((s.arrows.reduce((sum, a) => sum + a.points, 0) * 100) / 48, 0, 100),
};
