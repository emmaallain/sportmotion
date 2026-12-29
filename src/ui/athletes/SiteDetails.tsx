import { StyleSheet, Text, View } from 'react-native';

import { LODGING_CAPACITY, STAGES, siteLevel } from '@/game/athletes';
import type { SiteDef } from '@/game/athletes';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';

import { Body, Button } from '../components';
import { colors, font, icons, spacing } from '../theme';
import { MedalRow, siteAction } from './common';

/** Name, effect and next action of a site: shared by the map and by the list of sites. */
export function SiteDetails({ def }: { def: SiteDef }) {
  const village = useAthletes((s) => s.village);
  const dispatch = useAthletes((s) => s.dispatch);
  const [name, effect] = t.athletes.sites[def.id] ?? ['', ''];
  const level = village.sites[def.id];
  const action = siteAction(village, def);
  const labels = {
    unlock: t.athletes.village.unlock,
    build: t.athletes.village.build,
    upgrade: t.athletes.village.upgrade,
  };

  return (
    <View style={styles.block}>
      <Text style={styles.name}>{name}</Text>
      <Body muted>{effect}</Body>
      <Text style={styles.status}>
        {level === undefined
          ? `${icons.lock} ${t.athletes.village.locked}`
          : level === 0
            ? t.athletes.village.empty
            : t.athletes.village.level(level, def.levels.length)}
      </Text>
      {def.id === 'lodgings' ? (
        <Body muted>
          {t.athletes.village.host(
            village.delegations.length,
            LODGING_CAPACITY[siteLevel(village, 'lodgings')] ?? 1,
          )}
        </Body>
      ) : null}
      {action.kind === 'done' ? (
        <Text style={styles.done}>
          {icons.check} {t.athletes.village.done}
        </Text>
      ) : action.kind === 'locked' ? (
        <Body muted>
          {t.athletes.village.needsStage(
            t.athletes.stages[STAGES[action.stage - 1]?.key ?? 'camp'] ?? '',
          )}
        </Body>
      ) : (
        <View style={styles.action}>
          <MedalRow price={action.price} owned={village.medals} />
          <Button
            small
            testID={`site-action-${def.id}`}
            label={labels[action.kind]}
            accessibilityLabel={`${labels[action.kind]} : ${name}`}
            disabled={!action.affordable}
            onPress={() =>
              dispatch({
                type: action.kind === 'unlock' ? 'unlock_site' : 'upgrade_site',
                site: def.id,
              })
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { flex: 1, gap: 4 },
  name: { fontSize: font.label, fontWeight: '800', color: colors.text },
  status: { fontSize: font.body, fontWeight: '700', color: colors.text },
  done: { fontSize: font.body, fontWeight: '700', color: colors.success },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
