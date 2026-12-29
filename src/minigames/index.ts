import type { MiniGameId } from '@/game/athletes';

import { archery } from './archery';
import { basketball } from './basketball';
import { hurdles } from './hurdles';
import { minigolf } from './minigolf';
import { recovery } from './recovery';
import { sprint } from './sprint';
import { swimming } from './swimming';
import type { MiniGame } from './types';

export * from './types';

export type PlayableId = MiniGameId | 'recovery';

/** The state type of each game is private to it: the stage only passes it back and forth. */
export const GAMES = {
  basketball,
  minigolf,
  sprint,
  archery,
  swimming,
  hurdles,
  recovery,
} as unknown as Record<PlayableId, MiniGame>;
