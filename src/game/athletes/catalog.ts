import type { ActivityType } from '../economy/types';

export type StageId = 1 | 2 | 3 | 4;

export type DisciplineId = 'athletics' | 'endurance' | 'strength' | 'precision' | 'team';
export const DISCIPLINES: readonly DisciplineId[] = [
  'athletics',
  'endurance',
  'strength',
  'precision',
  'team',
];

/** Which discipline a real activity trains. */
export const ACTIVITY_DISCIPLINE: Record<ActivityType, DisciplineId> = {
  walk: 'athletics',
  run: 'athletics',
  swimming: 'endurance',
  cycling: 'endurance',
  strength: 'strength',
  stretch: 'precision',
  yoga: 'precision',
  mobility: 'precision',
  team_sport: 'team',
};

export type MiniGameId = 'basketball' | 'minigolf' | 'sprint' | 'archery' | 'swimming' | 'hurdles';
export const MINI_GAMES: readonly MiniGameId[] = [
  'basketball',
  'minigolf',
  'sprint',
  'archery',
  'swimming',
  'hurdles',
];

/** Disciplines that make a mini-game a little easier. */
export const GAME_DISCIPLINES: Record<MiniGameId, readonly DisciplineId[]> = {
  basketball: ['strength', 'team'],
  minigolf: ['precision'],
  sprint: ['athletics'],
  archery: ['precision'],
  swimming: ['endurance'],
  hurdles: ['athletics'],
};

/** Available from the first evening; the others come with their site. */
export const STARTING_GAMES: readonly MiniGameId[] = ['basketball', 'minigolf', 'sprint'];

export type SiteId =
  | 'lodgings'
  | 'track'
  | 'gym'
  | 'restaurant'
  | 'court'
  | 'physio'
  | 'pool'
  | 'golf'
  | 'range'
  | 'velodrome'
  | 'flags'
  | 'stadium'
  | 'arch';

export interface SiteDef {
  id: SiteId;
  stage: StageId;
  /** Silver medals to open the parcel. */
  unlock: number;
  /** Price of each level: bronze for sites (plus `UPGRADE_SILVER`), gold for monuments. */
  levels: readonly number[];
  monument: boolean;
  /** Training in this discipline is worth +10 % per level. */
  trains?: DisciplineId;
  game?: MiniGameId;
}

const site = (
  id: SiteId,
  stage: StageId,
  unlock: number,
  levels: readonly number[],
  extra: Partial<SiteDef> = {},
): SiteDef => ({ id, stage, unlock, levels, monument: false, ...extra });

export const SITES: readonly SiteDef[] = [
  site('lodgings', 1, 0, [80, 400, 1400]),
  site('track', 1, 6, [150, 350, 1600], { trains: 'athletics' }),
  site('gym', 1, 10, [180, 380, 1600], { trains: 'strength' }),
  site('restaurant', 1, 14, [200, 380, 1600]),
  site('court', 1, 18, [220, 400, 1800], { trains: 'team', game: 'basketball' }),
  site('physio', 2, 55, [400, 500, 2000]),
  site('pool', 2, 65, [500, 600, 2200], { trains: 'endurance', game: 'swimming' }),
  site('golf', 2, 65, [420, 500, 2000], { trains: 'precision', game: 'minigolf' }),
  site('range', 2, 75, [450, 500, 2000], { trains: 'precision', game: 'archery' }),
  site('velodrome', 3, 90, [800, 1000, 2600], { trains: 'endurance' }),
  site('flags', 3, 60, [15], { monument: true }),
  site('stadium', 3, 110, [1000, 1300, 3200], { trains: 'athletics', game: 'hurdles' }),
  site('arch', 4, 120, [60], { monument: true }),
];

/** Silver added to the bronze price of levels 1, 2 and 3 of a site. */
export const UPGRADE_SILVER: readonly number[] = [0, 18, 40];

export const getSite = (id: string): SiteDef | undefined => SITES.find((s) => s.id === id);

export type StageRequirement =
  | { type: 'sites_built'; min: number }
  | { type: 'sites_level'; level: number }
  | { type: 'delegations'; min: number }
  | { type: 'gold_earned'; min: number };

export interface StageDef {
  id: StageId;
  key: 'camp' | 'national' | 'international' | 'capital';
  advance: readonly StageRequirement[] | null;
}

export const STAGES: readonly StageDef[] = [
  {
    id: 1,
    key: 'camp',
    advance: [
      { type: 'sites_built', min: 4 },
      { type: 'delegations', min: 3 },
      { type: 'gold_earned', min: 13 },
    ],
  },
  {
    id: 2,
    key: 'national',
    advance: [
      { type: 'sites_built', min: 8 },
      { type: 'delegations', min: 8 },
      { type: 'gold_earned', min: 40 },
    ],
  },
  {
    id: 3,
    key: 'international',
    advance: [
      { type: 'sites_level', level: 2 },
      { type: 'delegations', min: 16 },
      { type: 'gold_earned', min: 100 },
    ],
  },
  { id: 4, key: 'capital', advance: null },
];

export interface CountryDef {
  /** ISO 3166-1 alpha-2, also used to build the flag emoji. */
  code: string;
  /** Bunting colours in the village (not an exact flag). */
  colors: readonly [string, string, string];
  /** Game affinity only: it says nothing about real results. */
  discipline: DisciplineId;
}

const R = '#C8453B';
const W = '#F4F1E8';
const B = '#3C5E9E';
const G = '#3F8A55';
const Y = '#E2B93B';
const K = '#3A3A38';
const O = '#DD8436';
const S = '#6FA9CF';

const COUNTRY_DATA: readonly [string, string, string, string][] = [
  ['FR', B, W, R],
  ['DZ', G, W, R],
  ['DE', K, R, Y],
  ['AR', S, W, S],
  ['AU', B, R, W],
  ['AT', R, W, R],
  ['BE', K, Y, R],
  ['BJ', G, Y, R],
  ['BR', G, Y, B],
  ['BF', R, Y, G],
  ['CM', G, R, Y],
  ['CA', R, W, R],
  ['CL', B, W, R],
  ['CN', R, Y, R],
  ['CO', Y, B, R],
  ['CD', S, Y, R],
  ['KR', W, R, B],
  ['CI', O, W, G],
  ['HR', R, W, B],
  ['DK', R, W, R],
  ['EG', R, W, K],
  ['ES', R, Y, R],
  ['EE', S, K, W],
  ['US', B, W, R],
  ['ET', G, Y, R],
  ['FI', W, B, W],
  ['GA', G, Y, B],
  ['GR', B, W, B],
  ['GN', R, Y, G],
  ['HT', B, R, W],
  ['HU', R, W, G],
  ['IN', O, W, G],
  ['IE', G, W, O],
  ['IS', B, W, R],
  ['IT', G, W, R],
  ['JM', G, Y, K],
  ['JP', W, R, W],
  ['KE', K, R, G],
  ['LB', R, W, G],
  ['LU', R, W, S],
  ['MG', W, R, G],
  ['ML', G, Y, R],
  ['MA', R, G, R],
  ['MU', R, B, Y],
  ['MX', G, W, R],
  ['NG', G, W, G],
  ['NO', R, W, B],
  ['NZ', B, W, R],
  ['NL', R, W, B],
  ['PE', R, W, R],
  ['PL', W, R, W],
  ['PT', G, R, Y],
  ['RO', B, Y, R],
  ['GB', B, W, R],
  ['SN', G, Y, R],
  ['CH', R, W, R],
  ['SE', B, Y, B],
  ['CZ', W, R, B],
  ['TG', G, Y, R],
  ['TN', R, W, R],
  ['TR', R, W, R],
  ['UA', B, Y, B],
  ['VN', R, Y, R],
  ['ZA', G, Y, B],
];

export const COUNTRIES: readonly CountryDef[] = COUNTRY_DATA.map(([code, a, b, c], i) => ({
  code,
  colors: [a, b, c],
  // spread evenly: an arbitrary affinity, on purpose
  discipline: DISCIPLINES[i % DISCIPLINES.length] as DisciplineId,
}));

export const getCountry = (code: string): CountryDef | undefined =>
  COUNTRIES.find((c) => c.code === code);

/** 🇫🇷 from "FR". */
export const flagEmoji = (code: string): string =>
  String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
