import type { DrawOp } from '@/render/draw';

import { clamp, disc, rect, seg } from './types';
import type { MiniGame } from './types';

interface Wall {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Course {
  start: readonly [number, number];
  hole: readonly [number, number];
  walls: readonly Wall[];
  sand?: readonly Wall[];
}

const FIELD: Wall = { x: 30, y: 30, w: 300, h: 460 };
const wall = (x: number, y: number, w: number, h: number): Wall => ({ x, y, w, h });

export const COURSES: readonly Course[] = [
  { start: [180, 440], hole: [180, 90], walls: [wall(110, 250, 140, 18)] },
  { start: [80, 440], hole: [280, 90], walls: [wall(30, 300, 190, 18), wall(150, 170, 180, 18)] },
  {
    start: [280, 440],
    hole: [80, 80],
    walls: [wall(170, 180, 18, 180)],
    sand: [wall(40, 220, 90, 70)],
  },
  { start: [180, 440], hole: [70, 80], walls: [wall(120, 30, 18, 140), wall(120, 260, 210, 18)] },
  {
    start: [80, 440],
    hole: [80, 90],
    walls: [wall(30, 260, 220, 18)],
    sand: [wall(240, 120, 80, 80)],
  },
  {
    start: [280, 440],
    hole: [180, 250],
    walls: [wall(110, 310, 140, 16), wall(110, 190, 16, 120), wall(234, 190, 16, 120)],
  },
];

export const MAX_STROKES = 6;
const BALL_R = 8;
const HOLE_R = 13;
const POWER = 6.5;
const MAX_SPEED = 780;

interface State {
  course: Course;
  assist: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  strokes: number;
  from: { x: number; y: number } | null;
  pull: { x: number; y: number } | null;
  holed: boolean;
}

const moving = (s: State) => s.vx !== 0 || s.vy !== 0;
const inside = (r: Wall, x: number, y: number) =>
  x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;

function step(s: State, dt: number): void {
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (s.x < FIELD.x + BALL_R || s.x > FIELD.x + FIELD.w - BALL_R) {
    s.vx *= -0.85;
    s.x = clamp(s.x, FIELD.x + BALL_R, FIELD.x + FIELD.w - BALL_R);
  }
  if (s.y < FIELD.y + BALL_R || s.y > FIELD.y + FIELD.h - BALL_R) {
    s.vy *= -0.85;
    s.y = clamp(s.y, FIELD.y + BALL_R, FIELD.y + FIELD.h - BALL_R);
  }
  for (const w of s.course.walls) {
    const nx = clamp(s.x, w.x, w.x + w.w);
    const ny = clamp(s.y, w.y, w.y + w.h);
    const dx = s.x - nx;
    const dy = s.y - ny;
    const d = Math.hypot(dx, dy);
    if (d >= BALL_R || d === 0) continue;
    // reflect on the contact normal
    const [ux, uy] = [dx / d, dy / d];
    const dot = s.vx * ux + s.vy * uy;
    if (dot < 0) {
      s.vx -= 1.85 * dot * ux;
      s.vy -= 1.85 * dot * uy;
    }
    s.x = nx + ux * BALL_R;
    s.y = ny + uy * BALL_R;
  }
}

/** Pull back, aim and release. The fewer strokes the better. */
export const minigolf: MiniGame<State> = {
  background: '#7FA95C',
  init: ({ rand, assist, level }) => {
    // two courses to begin with, two more per level of the mini-golf site
    const available = COURSES.slice(0, Math.min(COURSES.length, level * 2));
    const course = available[Math.floor(rand() * available.length)] ?? (COURSES[0] as Course);
    return {
      course,
      assist,
      x: course.start[0],
      y: course.start[1],
      vx: 0,
      vy: 0,
      strokes: 0,
      from: null,
      pull: null,
      holed: false,
    };
  },
  update: (s, dt) => {
    if (s.holed || !moving(s)) return;
    for (let i = 0; i < 4; i++) step(s, dt / 4);
    const speed = Math.hypot(s.vx, s.vy);
    const sandy = s.course.sand?.some((r) => inside(r, s.x, s.y));
    const next = speed - (sandy ? 900 : 230) * dt;
    const toHole = Math.hypot(s.x - s.course.hole[0], s.y - s.course.hole[1]);
    if (toHole < HOLE_R * (1 + s.assist * 2) && speed < 430) {
      s.holed = true;
      s.vx = s.vy = 0;
      [s.x, s.y] = s.course.hole;
    } else if (next <= 6) s.vx = s.vy = 0;
    else {
      s.vx *= next / speed;
      s.vy *= next / speed;
    }
  },
  input: (s, { kind, x, y }) => {
    if (moving(s) || s.holed || s.strokes >= MAX_STROKES) return;
    if (kind === 'down') s.from = { x, y };
    if (!s.from) return;
    s.pull = { x: s.from.x - x, y: s.from.y - y };
    if (kind !== 'up') return;
    const { x: px, y: py } = s.pull;
    s.from = null;
    s.pull = null;
    const length = Math.hypot(px, py);
    if (length < 12) return;
    const speed = Math.min(MAX_SPEED, length * POWER);
    s.vx = (px / length) * speed;
    s.vy = (py / length) * speed;
    s.strokes += 1;
  },
  draw: (s) => {
    const [hx, hy] = s.course.hole;
    const ops: DrawOp[] = [
      rect(FIELD.x - 12, FIELD.y - 12, FIELD.w + 24, FIELD.h + 24, '#A9794A', '#8B5E3A'),
      rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h, '#8FC47A'),
    ];
    for (let i = 0; i < 8; i += 2)
      ops.push(rect(FIELD.x, FIELD.y + i * 57.5, FIELD.w, 57.5, '#87BC72'));
    for (const r of s.course.sand ?? []) {
      ops.push(disc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, '#E0CC94', '#C9B27A', r.h / 2));
    }
    ops.push(disc(hx, hy, HOLE_R * (1 + s.assist), '#2E3A2C'));
    for (const w of s.course.walls) {
      ops.push(
        rect(w.x, w.y + 5, w.w, w.h, '#00000030'),
        rect(w.x, w.y, w.w, w.h, '#B0835A', '#8B5E3A'),
      );
    }
    if (s.pull && Math.hypot(s.pull.x, s.pull.y) > 12) {
      const length = Math.hypot(s.pull.x, s.pull.y);
      const k = Math.min(MAX_SPEED / POWER, length) / length;
      for (let i = 1; i <= 7; i++) {
        ops.push(
          disc(
            s.x + (s.pull.x * k * i) / 4,
            s.y + (s.pull.y * k * i) / 4,
            4.5 - i * 0.35,
            '#FFFFFFD0',
          ),
        );
      }
    }
    if (!s.holed)
      ops.push(
        disc(s.x + 2, s.y + 3, BALL_R, '#00000035'),
        disc(s.x, s.y, BALL_R, '#FFFFFF', '#C9C5BA'),
      );
    ops.push(seg(hx, hy, hx, hy - 52, '#F4F1E8', 3), {
      k: 'poly',
      pts: [hx, hy - 52, hx + 26, hy - 42, hx, hy - 32],
      fill: '#C0504A',
    });
    return ops;
  },
  hud: (s) => ({
    value: s.strokes,
    unit: 'strokes',
    hint: moving(s) ? 'golf_wait' : s.strokes === 0 ? 'golf_pull' : undefined,
  }),
  isOver: (s) => s.holed || (s.strokes >= MAX_STROKES && !moving(s)),
  score: (s) => (s.holed ? ([100, 85, 65, 50, 40, 25][s.strokes - 1] ?? 0) : 0),
};
