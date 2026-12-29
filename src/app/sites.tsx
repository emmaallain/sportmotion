import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { SITES } from '@/game/athletes';
import { t } from '@/i18n';
import { PARCELS } from '@/render/village';
import { useAthletes } from '@/state/athletesStore';
import { Screen } from '@/ui/Screen';
import { SpriteThumb } from '@/ui/SpriteThumb';
import { SiteDetails } from '@/ui/athletes/SiteDetails';
import { Button, Title } from '@/ui/components';
import { colors, radius, spacing } from '@/ui/theme';

/** Every parcel of the village as a list: the same actions as on the map. */
export default function SitesScreen() {
  const sites = useAthletes((s) => s.village.sites);
  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <Title style={styles.flex}>{t.athletes.sitesTitle}</Title>
        <Button
          small
          variant="ghost"
          testID="sites-close"
          label={t.common.close}
          onPress={() => router.back()}
        />
      </View>
      <FlatList
        data={SITES}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const { w, h } = PARCELS[item.id];
          const level = sites[item.id];
          return (
            <View style={[styles.card, level === undefined && styles.locked]}>
              <SpriteThumb
                kind="site"
                spriteId={`${item.id}:${Math.max(1, level ?? 1)}`}
                size={[w, h]}
                pixels={84}
                dimmed={!level}
              />
              <SiteDetails def={item} />
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  locked: { backgroundColor: colors.surfaceAlt },
});
