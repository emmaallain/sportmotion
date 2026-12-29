import type { DrawOp } from '@/render/draw';

import { FIELD_W, clamp, disc, rect, seg } from './types';
import type { MiniGame } from './types';

const DURATION = 40;
const GRAVITY = 900;
const LAUNCH = 860;
const BALL_Y = 440;
const RIM_Y = 150;
const RIM_R = 34;
const BALL_R = 17;
/** Baskets for 100 points (about 18 shots fit in an attempt). */
const TARGET = 14;

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Already went through (or beside) the rim. */
  passed: boolean;
}
interface State {
  time: number;
  rand: () => number;
  assist: number;
  hoopX: number;
  hoopPhase: number;
  spawnX: number;
  ball: Ball | null;
  /** Start of the current swipe. */
  from: { x: number; y: number } | null;
  aim: { x: number; y: number } | null;
  baskets: number;
  flash: number;
}

/** Swipe up towards the hoop; it starts moving after the third basket. */
export const basketball: MiniGame<State> = {
  background: '#E9D8B8',
  init: ({ rand, assist }) => ({
    time: DURATION,
    rand,
    assist,
    hoopX: FIELD_W / 2,
    hoopPhase: 0,
    spawnX: FIELD_W / 2,
    ball: null,
    from: null,
    aim: null,
    baskets: 0,
    flash: 0,
  }),
  update: (s, dt) => {
    s.time = Math.max(0, s.time - dt);
    s.flash = Math.max(0, s.flash - dt);
    if (s.baskets >= 3) {
      s.hoopPhase += dt * (0.8 + s.baskets * 0.06);
      s.hoopX = FIELD_W / 2 + Math.sin(s.hoopPhase) * 95;
    }
    const b = s.ball;
    if (!b) return;
    const before = b.y;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.passed && b.vy > 0 && before <= RIM_Y && b.y > RIM_Y) {
      b.passed = true;
      const off = Math.abs(b.x - s.hoopX);
      if (off < (RIM_R - 8) * (1 + s.assist * 1.6)) {
        s.baskets += 1;
        s.flash = 0.5;
        b.vx *= 0.15;
        b.x += (s.hoopX - b.x) * 0.6;
      } else if (off < RIM_R + BALL_R) {
        // off the rim
        b.vx = Math.sign(b.x - s.hoopX || 1) * 170;
        b.vy = -220;
      }
    }
    if (b.y > 560) {
      s.ball = null;
      s.spawnX = FIELD_W / 2 + (s.rand() - 0.5) * (s.baskets >= 2 ? 180 : 0);
    }
  },
  input: (s, { kind, x, y }) => {
    if (s.ball) return;
    if (kind === 'down') s.from = { x, y };
    if (kind === 'move' && s.from) s.aim = { x, y };
    if (kind !== 'up' || !s.from) return;
    const dx = x - s.from.x;
    const dy = s.from.y - y;
    s.from = null;
    s.aim = null;
    if (dy < 30) return;
    // the ball lands where the swipe points to
    s.ball = {
      x: s.spawnX,
      y: BALL_Y,
      vx: clamp((dx / dy) * 197, -330, 330),
      vy: -LAUNCH,
      passed: false,
    };
  },
  draw: (s) => {
    const ops: DrawOp[] = [
      rect(0, 330, FIELD_W, 190, '#C98B52'),
      seg(0, 330, FIELD_W, 330, '#F4F1E8', 4),
      disc(FIELD_W / 2, 480, 120, '#00000000', '#F4F1E8', 34),
      seg(s.hoopX, 175, s.hoopX, 330, '#7C8791', 7),
      rect(s.hoopX - 58, 66, 116, 80, '#F4F1E8', '#7C8791'),
      rect(s.hoopX - 24, 100, 48, 36, s.flash > 0 ? '#F0D27A' : '#F4F1E8', '#C0504A'),
    ];
    const net: DrawOp[] = [-1, -0.5, 0, 0.5, 1].map((k) =>
      seg(s.hoopX + k * RIM_R, RIM_Y, s.hoopX + k * RIM_R * 0.6, RIM_Y + 34, '#FFFFFFCC', 2),
    );
    const x = s.ball?.x ?? s.spawnX;
    const y = s.ball?.y ?? BALL_Y;
    const r = s.ball ? BALL_R + 9 * clamp((y - RIM_Y) / (BALL_Y - RIM_Y), 0, 1) : BALL_R + 9;
    const ball: DrawOp[] = [
      disc(x, y, r, '#DD8436', '#7A4A22'),
      seg(x - r, y, x + r, y, '#7A4A22', 1.6),
      seg(x, y - r, x, y + r, '#7A4A22', 1.6),
    ];
    const rim = [
      disc(s.hoopX, RIM_Y, RIM_R, '#00000000', '#C0504A', 9),
      disc(s.hoopX, RIM_Y, RIM_R + 1, '#00000000', '#C0504A', 10),
    ];
    // falling: the ball goes behind the front of the net
    if (s.ball && s.ball.vy > 0) ops.push(...ball, ...net, ...rim);
    else ops.push(...net, ...rim, ...ball);
    if (!s.ball && s.from && s.aim && s.from.y - s.aim.y > 10) {
      const k = (s.aim.x - s.from.x) / (s.from.y - s.aim.y);
      for (let i = 1; i <= 4; i++) ops.push(disc(x + k * i * 26, y - 20 - i * 26, 4, '#FFFFFFB0'));
    }
    return ops;
  },
  hud: (s) => ({
    value: s.baskets,
    unit: 'baskets',
    timeLeft: s.time,
    hint: s.baskets === 0 && !s.ball ? 'swipe_up' : undefined,
  }),
  isOver: (s) => s.time <= 0 && !s.ball,
  score: (s) => Math.min(100, (s.baskets * 100) / TARGET),
};
