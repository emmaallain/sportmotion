import { StyleSheet, Text, View } from 'react-native';

import { canPay, maxSiteLevel, siteLevel, upgradePrice } from '@/game/athletes';
import type { AthletesError, AthletesState, Medals, SiteDef } from '@/game/athletes';
import { t } from '@/i18n';

import { colors, font, spacing } from '../theme';

export const MEDAL_ICONS = { bronze: '🥉', silver: '🥈', gold: '🥇' } as const;
export const MEDAL_IDS = ['bronze', 'silver', 'gold'] as const;

export const DISCIPLINE_ICONS = {
  athletics: '🏃',
  endurance: '🚴',
  strength: '🏋️',
  precision: '🎯',
  team: '🤝',
} as const;

export const GAME_ICONS = {
  basketball: '🏀',
  minigolf: '⛳',
  sprint: '🏃',
  archery: '🏹',
  swimming: '🏊',
  hurdles: '🚧',
  recovery: '🧘',
} as const;

/** "🥉 150  🥈 18"; what the player cannot afford is shown in red. */
export function MedalRow({ price, owned }: { price: Medals; owned?: Medals }) {
  const parts = MEDAL_IDS.filter((m) => price[m] > 0);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={parts
        .map((m) => t.athletes.medalCount(price[m], t.athletes.medals[m]))
        .join(', ')}
    >
      {parts.map((m) => (
        <Text key={m} style={[styles.amount, owned && owned[m] < price[m] && styles.missing]}>
          {MEDAL_ICONS[m]} {price[m]}
        </Text>
      ))}
    </View>
  );
}

export const medalText = (medals: Medals): string =>
  MEDAL_IDS.filter((m) => medals[m] > 0)
    .map((m) => `+${medals[m]} ${MEDAL_ICONS[m]}`)
    .join('  ');

export type SiteAction =
  | { kind: 'unlock' | 'build' | 'upgrade'; price: Medals; affordable: boolean }
  | { kind: 'locked'; stage: SiteDef['stage'] }
  | { kind: 'done' };

/** What the player can do next with a site. */
export function siteAction(state: AthletesState, def: SiteDef): SiteAction {
  if (state.sites[def.id] === undefined) {
    if (def.stage > state.stage) return { kind: 'locked', stage: def.stage };
    const price = { bronze: 0, silver: def.unlock, gold: 0 };
    return { kind: 'unlock', price, affordable: canPay(state.medals, price) };
  }
  const level = siteLevel(state, def.id);
  const price = upgradePrice(def, level);
  if (!price) return { kind: 'done' };
  if (level >= maxSiteLevel(state, def.id)) {
    const stage = level === 1 ? 2 : def.id === 'lodgings' ? 3 : 4;
    return { kind: 'locked', stage };
  }
  return {
    kind: level === 0 ? 'build' : 'upgrade',
    price,
    affordable: canPay(state.medals, price),
  };
}

export function athletesErrorMessage(error: AthletesError | { code: string }): string {
  if (error.code === 'activity_rejected' && 'reason' in error) {
    return t.errors.activity[error.reason] ?? t.errors.invalid;
  }
  const generic = (t.errors as Record<string, unknown>)[error.code];
  return (
    t.athletes.errors[error.code] ?? (typeof generic === 'string' ? generic : t.errors.invalid)
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  amount: { fontSize: font.body, fontWeight: '700', color: colors.text },
  missing: { color: colors.danger },
});
