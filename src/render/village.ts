import { SITES, getCountry, siteLevel } from '@/game/athletes';
import type { AthletesState, SiteId } from '@/game/athletes';

import { IsoPen, alpha, shade } from './draw';
import type { DrawOp } from './draw';
import { depthOrder } from './iso';

/**
 * The athletes' village: a fixed plan. Tall buildings stand along the two back edges, flat
 * sports grounds in front, so nothing hides the alleys where the athletes walk.
 */
export const VILLAGE_SIZE = 23;

export interface Parcel {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PARCELS: Record<SiteId, Parcel> = {
  lodgings: { x: 1, y: 1, w: 5, h: 4 },
  restaurant: { x: 7, y: 1, w: 3, h: 4 },
  gym: { x: 11, y: 1, w: 5, h: 4 },
  stadium: { x: 17, y: 1, w: 5, h: 7 },
  physio: { x: 1, y: 7, w: 4, h: 3 },
  pool: { x: 1, y: 11, w: 4, h: 5 },
  velodrome: { x: 0, y: 17, w: 5, h: 5 },
  flags: { x: 7, y: 7, w: 3, h: 3 },
  track: { x: 11, y: 9, w: 11, h: 5 },
  court: { x: 7, y: 11, w: 3, h: 5 },
  golf: { x: 11, y: 15, w: 5, h: 4 },
  range: { x: 17, y: 15, w: 5, h: 4 },
  arch: { x: 8, y: 18, w: 2, h: 3 },
};

export const VILLAGE_VIEW = { x: 0.5, y: 0.5, w: 16, h: 16 };

const C = {
  grass: '#8DB667',
  grassDark: '#7FA95C',
  path: '#D8C6A0',
  soil: '#B99A6F',
  wall: '#EFE6D2',
  wallWarm: '#E6CFA0',
  roof: '#A8523A',
  slate: '#5F6B78',
  wood: '#A9794A',
  woodDark: '#8B5E3A',
  glass: '#9CC4D4',
  white: '#F4F1E8',
  stone: '#A9A79E',
  concrete: '#C9C5BA',
  track: '#B9604A',
  water: '#6FB3D6',
  waterLight: '#A5D3E8',
  court: '#C98B52',
  green: '#6FAE5C',
  metal: '#7C8791',
  gold: '#D9AE3C',
  leaf: '#5E9448',
  red: '#C0504A',
  blue: '#4F7FB0',
};

// ───────────────────────────── building blocks ─────────────────────────────

function windows(pen: IsoPen, x0: number, y0: number, x1: number, y1: number, z: number) {
  const nx = Math.max(1, Math.round((x1 - x0) * 1.5));
  const ny = Math.max(1, Math.round((y1 - y0) * 1.5));
  for (let i = 0; i < nx; i++) {
    const c = x0 + ((x1 - x0) * (i + 0.5)) / nx;
    pen.onLeftWall(y1, c - 0.17, c + 0.17, z, z + 0.34, C.white);
    pen.onLeftWall(y1, c - 0.13, c + 0.13, z + 0.04, z + 0.3, C.glass);
  }
  for (let i = 0; i < ny; i++) {
    const c = y0 + ((y1 - y0) * (i + 0.5)) / ny;
    pen.onRightWall(x1, c - 0.17, c + 0.17, z, z + 0.34, shade(C.white, 0.85));
    pen.onRightWall(x1, c - 0.13, c + 0.13, z + 0.04, z + 0.3, shade(C.glass, 0.82));
  }
}

function block(
  pen: IsoPen,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  floors: number,
  wall: string,
  roof: string,
  kind: 'flat' | 'gable' | 'hip' = 'flat',
): number {
  const height = floors * 0.62 + 0.1;
  pen.shadow(x0, y0, x1, y1);
  pen.box(x0, y0, x1, y1, 0, height, wall);
  for (let f = 0; f < floors; f++) windows(pen, x0, y0, x1, y1, f * 0.62 + 0.2);
  const door = (x0 + x1) / 2;
  pen.onLeftWall(y1, door - 0.18, door + 0.18, 0, 0.46, C.woodDark);
  if (kind === 'flat')
    pen.box(x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, height, height + 0.1, roof);
  else if (kind === 'hip') pen.hip(x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, height, 0.7, roof);
  else {
    const axis = x1 - x0 >= y1 - y0 ? 'x' : 'y';
    pen.gable(x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, height, 0.6, roof, axis, wall);
  }
  return height;
}

function tree(pen: IsoPen, x: number, y: number, s = 0.8) {
  pen.ellipse([x + 0.08, y + 0.08, 0], 14 * s, 6 * s, '#1e2a1a2e');
  pen.line([x, y, 0], [x, y, 0.5 * s], '#7A5536', 4 * s);
  pen.ellipse([x, y, 0.75 * s], 16 * s, 14 * s, shade(C.leaf, 0.85));
  pen.ellipse([x - 0.05, y - 0.05, 0.95 * s], 12 * s, 11 * s, shade(C.leaf, 1.12));
}

function mast(pen: IsoPen, x: number, y: number, h: number, colors: readonly string[]) {
  pen.line([x, y, 0], [x, y, h], C.metal, 2);
  colors.forEach((c, i) => {
    const a = x + i * 0.17;
    pen.poly(
      [
        [a, y, h],
        [a + 0.17, y, h],
        [a + 0.17, y, h - 0.36],
        [a, y, h - 0.36],
      ],
      c,
    );
  });
}

function floodlight(pen: IsoPen, x: number, y: number) {
  pen.line([x, y, 0], [x, y, 2], C.metal, 2.5);
  pen.box(x - 0.16, y - 0.06, x + 0.16, y + 0.06, 1.95, 2.15, C.white);
}

/** Rows of seats going up towards the back (low y). */
function stand(pen: IsoPen, x0: number, x1: number, y0: number, rows: number, color: string) {
  for (let i = 0; i < rows; i++) {
    const top = (rows - i) * 0.24;
    pen.box(
      x0,
      y0 + i * 0.26,
      x1,
      y0 + (i + 1) * 0.26,
      0,
      top,
      C.concrete,
      i % 2 ? color : shade(color, 1.2),
    );
  }
}

const hoop = (pen: IsoPen, x: number, y: number, dir: 1 | -1) => {
  pen.line([x, y, 0], [x, y, 1], C.metal, 2.5);
  pen.poly(
    [
      [x - 0.28, y, 0.85],
      [x + 0.28, y, 0.85],
      [x + 0.28, y, 1.25],
      [x - 0.28, y, 1.25],
    ],
    C.white,
    C.red,
  );
  pen.ellipse([x, y + 0.16 * dir, 0.9], 6, 3, '#00000000', '#DD8436');
};

// ───────────────────────────── sites ─────────────────────────────

type SiteSprite = (pen: IsoPen, w: number, h: number, level: number, state: AthletesState) => void;

const SPRITES: Record<SiteId, SiteSprite> = {
  lodgings: (pen, w, _h, level, state) => {
    block(
      pen,
      0.3,
      0.4,
      2.2,
      2.4,
      level,
      C.wall,
      level > 1 ? C.slate : C.roof,
      level > 1 ? 'flat' : 'gable',
    );
    block(
      pen,
      2.7,
      0.4,
      w - 0.3,
      2.4,
      Math.max(1, level + (level > 1 ? 1 : 0)),
      C.wallWarm,
      C.slate,
      level > 1 ? 'flat' : 'gable',
    );
    if (level > 1) tree(pen, 0.6, 3.2);
    if (level > 2) tree(pen, 1.6, 3.3, 0.7);
    mast(pen, w - 1.1, 3.3, 1.7, getCountry(state.delegations[0] ?? '')?.colors ?? [C.white]);
  },
  restaurant: (pen, w, _h, level) => {
    const top = block(
      pen,
      0.3,
      0.3,
      w - 0.3,
      2.1,
      level > 2 ? 2 : 1,
      C.wallWarm,
      C.roof,
      level > 1 ? 'hip' : 'gable',
    );
    pen.poly(
      [
        [0.3, 2.1, 0.62],
        [w - 0.3, 2.1, 0.62],
        [w - 0.3, 2.5, 0.48],
        [0.3, 2.5, 0.48],
      ],
      C.red,
    );
    if (level > 2) pen.box(0.5, 0.5, 0.75, 0.75, top, top + 0.9, C.roof);
    for (let i = 0; i < level; i++) {
      const x = 0.6 + i * 0.85;
      pen.ellipse([x, 3.2, 0.24], 9, 5, C.white, C.stone);
      pen.line([x, 3.2, 0.3], [x, 3.2, 0.8], C.metal, 1.5);
      pen.hip(x - 0.32, 2.88, x + 0.32, 3.52, 0.75, 0.22, i % 2 ? C.blue : C.gold);
    }
  },
  gym: (pen, w, _h, level) => {
    const z = 0.8 + level * 0.28;
    pen.shadow(0.3, 0.3, w - 0.3, 3);
    pen.box(0.3, 0.3, w - 0.3, 3, 0, z, level > 1 ? C.wall : C.concrete);
    windows(pen, 0.3, 0.3, w - 0.3, 3, z - 0.55);
    pen.onLeftWall(3, w / 2 - 0.5, w / 2 + 0.5, 0, 0.55, C.blue);
    pen.gable(0.2, 0.2, w - 0.2, 3.1, z, 0.5, level > 2 ? C.blue : C.slate, 'x', C.wall);
    if (level > 1) block(pen, 0.4, 3.05, 1.7, 3.8, 1, C.wallWarm, C.slate);
    // dumbbell sign
    pen.line([w - 1.4, 3.4, 0.55], [w - 0.8, 3.4, 0.55], C.metal, 3);
    pen.ellipse([w - 1.4, 3.4, 0.55], 4, 7, '#3A3F44');
    pen.ellipse([w - 0.8, 3.4, 0.55], 4, 7, '#3A3F44');
  },
  physio: (pen, w, _h, level) => {
    const top = block(
      pen,
      0.3,
      0.3,
      level > 1 ? w - 0.3 : 2.7,
      1.9,
      level > 2 ? 2 : 1,
      C.white,
      '#7FB09B',
    );
    const cx = level > 1 ? w - 1 : 2;
    pen.box(cx - 0.1, 1.0, cx + 0.1, 1.5, top + 0.1, top + 0.3, C.green);
    pen.box(cx - 0.28, 1.15, cx + 0.28, 1.35, top + 0.1, top + 0.3, C.green);
    tree(pen, w - 0.6, 2.5, 0.7);
    if (level > 1) {
      pen.ellipse([1.1, 2.45, 0.02], 20, 9, C.stone);
      pen.ellipse([1.1, 2.45, 0.05], 16, 7, C.waterLight);
    }
  },
  pool: (pen, w, h, level) => {
    pen.tile(0.15, 0.15, w - 0.15, h - 0.15, 0.02, '#DDD6C4', C.stone);
    const x0 = 1.2;
    pen.tile(x0, 0.7, w - 0.5, h - 0.6, 0.03, C.water, C.white);
    const lanes = 2 + level;
    for (let i = 1; i < lanes; i++) {
      const x = x0 + ((w - 0.5 - x0) * i) / lanes;
      pen.line([x, 0.7, 0.04], [x, h - 0.6, 0.04], i % 2 ? C.red : C.white, 1.5);
    }
    for (let i = 0; i < lanes; i++) {
      const x = x0 + ((w - 0.5 - x0) * (i + 0.5)) / lanes;
      pen.box(x - 0.14, 0.42, x + 0.14, 0.68, 0, 0.2, C.blue);
    }
    if (level > 1) block(pen, 0.25, 0.4, 1.0, 2.2, 1, C.wall, C.blue);
    if (level > 2) {
      pen.line([0.6, 3.6, 0], [0.6, 3.6, 1.7], C.metal, 4);
      pen.box(0.45, 3.45, 1.7, 3.75, 1.65, 1.75, C.white);
      pen.box(0.45, 3.45, 1.4, 3.75, 0.85, 0.93, C.white);
    }
  },
  velodrome: (pen, w, h, level) => {
    const c = [w / 2, h / 2] as const;
    pen.ellipse([c[0], c[1], 0], 78, 39, '#1e2a1a2e');
    pen.ellipse([c[0], c[1], 0.12], 76, 38, shade(C.wood, 0.75));
    pen.ellipse([c[0], c[1], 0.32], 74, 37, C.wood);
    pen.ellipse([c[0], c[1], 0.28], 60, 30, shade(C.wood, 1.2), C.blue);
    pen.ellipse([c[0], c[1], 0.12], 46, 22, level > 1 ? C.green : C.soil, C.white);
    if (level > 1) stand(pen, 1.6, 3.4, 0.1, 3, C.blue);
    if (level > 2) {
      // light canopy ring
      pen.ellipse([c[0], c[1], 1.5], 84, 42, alpha('#FFFFFF', 0.22), C.white);
      for (const [x, y] of [
        [0.3, 2.5],
        [2.5, 0.3],
        [4.7, 2.5],
        [2.5, 4.7],
      ] as const) {
        pen.line([x, y, 0], [x, y, 1.5], C.white, 2.5);
      }
    }
  },
  flags: (pen, w, h, _level, state) => {
    pen.tile(0.1, 0.1, w - 0.1, h - 0.1, 0.02, '#E2D6B8', C.stone);
    pen.ellipse([w / 2, h / 2, 0.03], 24, 12, C.stone);
    pen.ellipse([w / 2, h / 2, 0.06], 20, 10, C.waterLight);
    const codes = state.delegations.slice(0, 12);
    codes.forEach((code, i) => {
      const a = (i / Math.max(8, codes.length)) * Math.PI * 2 - Math.PI * 0.75;
      const x = w / 2 + Math.cos(a) * 1.2;
      const y = h / 2 + Math.sin(a) * 1.2;
      mast(pen, x, y, 1.5, getCountry(code)?.colors ?? [C.white]);
    });
  },
  track: (pen, w, h, level) => {
    // stadium-shaped oval made of two half discs and a straight
    const oval = (inset: number, color: string, stroke?: string) => {
      const r = h / 2 - inset;
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 14; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / 14;
        pts.push([w - h / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 0.02]);
      }
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI / 2 + (Math.PI * i) / 14;
        pts.push([h / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 0.02]);
      }
      pen.poly(pts, color, stroke);
    };
    oval(0.1, level > 1 ? C.track : C.soil, shade(C.track, 0.8));
    const lanes = 1 + level;
    for (let i = 1; i <= lanes; i++)
      oval(0.1 + (i * 1.1) / (lanes + 1), '#00000000', alpha('#FFFFFF', 0.8));
    oval(1.2, C.green, C.white);
    pen.line([w / 2, 0.1, 0.03], [w / 2, 1.2, 0.03], C.white, 2.5);
    if (level > 1) {
      pen.ellipse([w - 3, h / 2, 0.03], 16, 8, '#D9C28E');
      pen.box(3, 2.2, 4, 2.8, 0, 0.18, C.blue);
    }
    if (level > 2) for (const x of [0.6, w - 0.6]) floodlight(pen, x, 0.3);
  },
  court: (pen, w, h, level) => {
    pen.tile(0.1, 0.1, w - 0.1, h - 0.1, 0.02, level > 1 ? C.court : C.concrete, C.white);
    const line = (a: [number, number], b: [number, number]) =>
      pen.line([a[0], a[1], 0.03], [b[0], b[1], 0.03], C.white, 1.6);
    line([0.1, h / 2], [w - 0.1, h / 2]);
    pen.ellipse([w / 2, h / 2, 0.03], 18, 9, '#00000000', C.white);
    for (const y of [0.1, h - 1.2]) {
      pen.tile(
        w / 2 - 0.55,
        y,
        w / 2 + 0.55,
        y + 1.1,
        0.025,
        level > 1 ? C.blue : shade(C.concrete, 0.9),
        C.white,
      );
    }
    hoop(pen, w / 2, 0.3, 1);
    hoop(pen, w / 2, h - 0.3, -1);
    pen.ellipse([w / 2 + 0.5, h / 2 + 0.3, 0.1], 5, 5, '#DD8436', '#7A4A22');
    if (level > 2) for (const x of [0.15, w - 0.15]) floodlight(pen, x, h / 2);
  },
  golf: (pen, w, h, level) => {
    pen.tile(0.05, 0.05, w - 0.05, h - 0.05, 0.02, shade(C.green, 0.92), shade(C.green, 0.75));
    const holes = [
      [0.4, 0.4, 2.2, 1.3],
      [2.7, 0.4, 4.6, 1.3],
      [0.4, 2.3, 2.2, 3.5],
      [2.7, 2.3, 4.6, 3.5],
    ] as const;
    holes.slice(0, level + 1).forEach(([x0, y0, x1, y1], i) => {
      pen.box(x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08, 0, 0.08, C.wood, C.wood);
      pen.tile(x0, y0, x1, y1, 0.09, shade(C.green, 1.25));
      const fx = x1 - 0.35;
      const fy = (y0 + y1) / 2;
      pen.ellipse([fx, fy, 0.1], 4, 2, '#2E3A2C');
      pen.line([fx, fy, 0.1], [fx, fy, 0.9], C.white, 1.6);
      pen.poly(
        [
          [fx, fy, 0.9],
          [fx + 0.36, fy, 0.78],
          [fx, fy, 0.66],
        ],
        i % 2 ? C.gold : C.red,
      );
    });
    if (level > 2) {
      block(pen, 1.7, 1.45, 2.9, 2.15, 1, C.wall, C.roof, 'hip');
    } else tree(pen, 2.45, 1.85, 0.7);
  },
  range: (pen, w, h, level) => {
    pen.tile(0.05, 0.05, w - 0.05, h - 0.05, 0.02, C.green, shade(C.green, 0.75));
    const targets = 1 + level;
    for (let i = 0; i < targets; i++) {
      const x = 0.7 + ((w - 1.4) * i) / Math.max(1, targets - 1);
      pen.tile(x - 0.28, 0.6, x + 0.28, h - 0.2, 0.025, shade(C.green, 1.18));
      pen.line([x - 0.2, 0.5, 0], [x, 0.5, 0.75], C.woodDark, 2.5);
      pen.line([x + 0.2, 0.5, 0], [x, 0.5, 0.75], C.woodDark, 2.5);
      [
        ['#F4F1E8', 13],
        ['#3A3F44', 10.5],
        [C.blue, 8],
        [C.red, 5.5],
        [C.gold, 3],
      ].forEach(([c, r]) =>
        pen.ellipse([x, 0.55, 0.62], (r as number) * 0.85, r as number, c as string),
      );
    }
    if (level > 1) {
      pen.box(0.3, h - 0.7, w - 0.3, h - 0.62, 0, 0.28, C.wood);
    }
    if (level > 2) {
      for (const [x, y] of [
        [0.4, h - 1.05],
        [w - 0.4, h - 1.05],
        [0.4, h - 0.35],
        [w - 0.4, h - 0.35],
      ] as const) {
        pen.line([x, y, 0], [x, y, 1.1], C.woodDark, 2.5);
      }
      pen.gable(0.3, h - 1.1, w - 0.3, h - 0.3, 1.1, 0.3, C.roof, 'x');
    }
  },
  stadium: (pen, w, h, level) => {
    pen.shadow(0.1, 0.1, w - 0.1, h - 0.1);
    pen.box(0.1, 0.1, w - 0.1, h - 0.1, 0, 0.12, C.concrete);
    pen.tile(1.3, 1.6, w - 0.4, h - 0.5, 0.13, C.track, C.white);
    pen.tile(1.8, 2.1, w - 0.9, h - 1, 0.14, C.green, C.white);
    const rows = 3 + level;
    stand(pen, 0.2, w - 0.2, 0.15, Math.min(5, rows), C.blue);
    // side stand, along the left edge
    for (let i = 0; i < rows - 1 && i < 4; i++) {
      pen.box(
        0.15 + i * 0.26,
        1.7,
        0.15 + (i + 1) * 0.26,
        h - 0.3,
        0.12,
        (5 - i) * 0.24,
        C.concrete,
        i % 2 ? C.red : shade(C.red, 1.2),
      );
    }
    if (level > 1) {
      pen.poly(
        [
          [0, 0, 2],
          [w, 0, 2],
          [w, 1.1, 1.75],
          [0, 1.1, 1.75],
        ],
        C.white,
        C.stone,
      );
      for (const x of [0.1, w - 0.1]) pen.line([x, 0.1, 0.1], [x, 0.1, 2], C.metal, 3);
    }
    if (level > 2) for (const y of [2, h - 0.4]) floodlight(pen, w - 0.15, y);
    // hurdles
    for (const y of [2.6, 3.8, 5]) {
      pen.line([w - 0.85, y, 0.14], [w - 0.45, y, 0.14], C.white, 1);
      pen.line([w - 0.85, y, 0.42], [w - 0.45, y, 0.42], C.red, 2.5);
    }
  },
  arch: (pen, w, h) => {
    pen.tile(0, 0, w, h, 0.02, '#E2D6B8', C.stone);
    const gold = C.gold;
    pen.box(0.2, 1.2, 0.6, 1.8, 0, 1.9, C.white);
    pen.box(w - 0.6, 1.2, w - 0.2, 1.8, 0, 1.9, C.white);
    pen.box(0.1, 1.15, w - 0.1, 1.85, 1.9, 2.3, gold);
    pen.ellipse([w / 2, 1.5, 2.65], 9, 9, shade(gold, 1.25), shade(gold, 0.75));
    pen.ellipse([w / 2, 1.5, 2.65], 5, 5, gold);
  },
};

/** One site at the given level; level 0 is an open, empty parcel; undefined is locked. */
export function siteSprite(
  id: SiteId,
  level: number | undefined,
  state: AthletesState,
  ox = 0,
  oy = 0,
): DrawOp[] {
  const { w, h } = PARCELS[id];
  const pen = new IsoPen(ox, oy);
  if (level === undefined) {
    pen.tile(0.1, 0.1, w - 0.1, h - 0.1, 0.01, alpha('#5D7048', 0.35), alpha('#FFFFFF', 0.35));
    const c = [w / 2, h / 2] as const;
    pen.box(c[0] - 0.24, c[1] - 0.08, c[0] + 0.24, c[1] + 0.08, 0.15, 0.55, C.concrete);
    pen.line([c[0] - 0.14, c[1], 0.55], [c[0] - 0.14, c[1], 0.78], C.metal, 3);
    pen.line([c[0] + 0.14, c[1], 0.55], [c[0] + 0.14, c[1], 0.78], C.metal, 3);
    pen.line([c[0] - 0.14, c[1], 0.78], [c[0] + 0.14, c[1], 0.78], C.metal, 3);
    return pen.ops;
  }
  if (level === 0) {
    pen.tile(0.1, 0.1, w - 0.1, h - 0.1, 0.01, C.soil, shade(C.soil, 0.8));
    for (const [x, y] of [
      [0.2, 0.2],
      [w - 0.2, 0.2],
      [0.2, h - 0.2],
      [w - 0.2, h - 0.2],
    ] as const) {
      pen.line([x, y, 0], [x, y, 0.4], C.woodDark, 3);
    }
    pen.line([0.2, h - 0.2, 0.3], [w - 0.2, h - 0.2, 0.3], C.gold, 2);
    pen.line([w - 0.2, 0.2, 0.3], [w - 0.2, h - 0.2, 0.3], C.gold, 2);
    pen.box(w / 2 - 0.5, h / 2 - 0.3, w / 2 + 0.4, h / 2 + 0.2, 0, 0.25, C.wood);
    return pen.ops;
  }
  if (id !== 'track' && id !== 'flags' && id !== 'arch') {
    pen.tile(0.05, 0.05, w - 0.05, h - 0.05, 0.005, shade(C.grass, 1.1));
  }
  SPRITES[id](pen, w, h, level, state);
  return pen.ops;
}

export function buildVillageScene(state: AthletesState): DrawOp[] {
  const pen = new IsoPen();
  const n = VILLAGE_SIZE;
  pen.tile(-0.2, -0.2, n + 0.2, n + 0.2, -0.02, '#6E9650');
  pen.tile(0, 0, n, n, 0, C.grass);
  for (let x = 0; x < n; x++) {
    for (let y = (x + 1) % 2; y < n; y += 2) pen.tile(x, y, x + 1, y + 1, 0, shade(C.grass, 0.965));
  }
  // alleys
  pen.tile(1, 5.2, 16.6, 6.8, 0.004, C.path);
  pen.tile(5.2, 5.2, 6.8, 22, 0.004, C.path);
  pen.tile(10.1, 5.2, 10.9, 20, 0.004, C.path);
  pen.tile(10.1, 14.1, 22, 14.9, 0.004, C.path);
  // the trees of the two back edges stand behind every building
  for (const [x, y] of [
    [6.5, 0.5],
    [10.5, 0.5],
    [16.5, 0.5],
    [0.5, 6.2],
    [0.5, 10.5],
    [0.5, 16.4],
  ] as const) {
    tree(pen, x, y, 0.9);
  }
  const ops = pen.ops;
  const sites = SITES.map((def) => ({ id: def.id, ...PARCELS[def.id] }));
  for (const i of depthOrder(sites)) {
    const s = sites[i];
    if (s) ops.push(...siteSprite(s.id, state.sites[s.id], state, s.x, s.y));
  }
  const front = new IsoPen();
  for (const [x, y] of [
    [12.5, 21],
    [15.5, 21.4],
    [19.5, 20.6],
    [21.6, 21.8],
  ] as const) {
    tree(front, x, y, 0.9);
  }
  return [...ops, ...front.ops];
}

// ───────────────────────────── athletes ─────────────────────────────

/** Closed walks along the alleys. */
const ROUTES: readonly (readonly [number, number])[][] = [
  [
    [5.5, 5.7],
    [16, 5.7],
    [16, 6.3],
    [5.5, 6.3],
  ],
  [
    [5.7, 6],
    [5.7, 15],
    [6.3, 15],
    [6.3, 6],
  ],
  [
    [6, 6],
    [10.4, 6],
    [10.4, 14.4],
    [21, 14.4],
    [21, 14.7],
    [10.6, 14.7],
    [10.6, 6.3],
  ],
];

function along(route: readonly (readonly [number, number])[], distance: number): [number, number] {
  const lengths = route.map((p, i) => {
    const q = route[(i + 1) % route.length] ?? p;
    return Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
  });
  const total = lengths.reduce((a, b) => a + b, 0);
  let left = ((distance % total) + total) % total;
  for (let i = 0; i < route.length; i++) {
    const length = lengths[i] ?? 0;
    if (left <= length) {
      const p = route[i] as readonly [number, number];
      const q = (route[(i + 1) % route.length] ?? p) as readonly [number, number];
      const k = length === 0 ? 0 : left / length;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    }
    left -= length;
  }
  return [route[0]?.[0] ?? 0, route[0]?.[1] ?? 0];
}

/** Two athletes per delegation (14 at most), jogging around the village at time `t` (seconds). */
export function athletesOps(state: AthletesState, t: number): DrawOp[] {
  const pen = new IsoPen();
  const people = state.delegations
    .slice(0, 7)
    .flatMap((code, i) => [0, 1].map((k) => ({ code, seed: i * 2 + k })));
  const placed = people
    .map(({ code, seed }) => {
      const speed = 0.7 + (seed % 4) * 0.25;
      const [x, y] = along(ROUTES[seed % ROUTES.length] ?? [], seed * 7.3 + t * speed);
      return { x, y, seed, speed, colors: getCountry(code)?.colors ?? [C.white, C.white, C.white] };
    })
    .sort((a, b) => a.x + a.y - (b.x + b.y));
  for (const { x, y, seed, speed, colors } of placed) {
    const step = Math.sin(t * speed * 9 + seed);
    const lift = Math.abs(step) * 0.05;
    const skin = ['#E3B48C', '#8A5A3C', '#C98F64', '#5E3E2B'][seed % 4] as string;
    pen.ellipse([x, y, 0], 6, 3, '#1e2a1a40');
    pen.line([x, y, 0.28 + lift], [x + step * 0.1, y, 0.02], '#3A3F44', 2.5);
    pen.line([x, y, 0.28 + lift], [x - step * 0.1, y, 0.02], '#3A3F44', 2.5);
    pen.line([x, y, 0.26 + lift], [x, y, 0.52 + lift], colors[0], 6);
    pen.line([x, y, 0.4 + lift], [x, y, 0.46 + lift], colors[1], 6);
    pen.ellipse([x, y, 0.66 + lift], 3.6, 3.8, skin);
  }
  return pen.ops;
}

/** Site under a tapped tile. Walls rise above the footprint: look just in front too. */
export function siteAt(x: number, y: number, state: AthletesState): SiteId | null {
  const hit = (tx: number, ty: number) =>
    SITES.find(({ id }) => {
      const p = PARCELS[id];
      return tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h;
    })?.id;
  const direct = hit(x, y);
  if (direct) return direct;
  for (const k of [1, 2]) {
    const front = hit(x + k, y + k);
    if (front && siteLevel(state, front) > 0) return front;
  }
  return null;
}
