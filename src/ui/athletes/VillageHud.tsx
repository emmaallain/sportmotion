import { StyleSheet, Text, View } from 'react-native';

import { STAGES, athletesDay, stageProgress } from '@/game/athletes';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';

import { ProgressBar } from '../components';
import { colors, font, icons, radius, spacing } from '../theme';
import { MEDAL_ICONS, MEDAL_IDS } from './common';

/** Top bar of the athletes' village: medals, stage and streak. */
export function VillageHud() {
  const village = useAthletes((s) => s.village);
  const today = useAthletes((s) => s.today);
  const multiplier = athletesDay(village, today).multiplier;
  const steps = stageProgress(village);
  const progress =
    steps.length === 0 ? 1 : steps.reduce((sum, s) => sum + s.current / s.target, 0) / steps.length;
  const stage = t.athletes.stages[STAGES[village.stage - 1]?.key ?? 'camp'];

  return (
    <View style={styles.hud} accessibilityRole="summary">
      <View style={styles.row}>
        {MEDAL_IDS.map((m) => (
          <View
            key={m}
            testID={`hud-${m}`}
            style={styles.pill}
            accessible
            accessibilityLabel={t.athletes.medalCount(village.medals[m], t.athletes.medals[m])}
          >
            <Text style={styles.icon}>{MEDAL_ICONS[m]}</Text>
            <Text style={styles.value}>{village.medals[m].toLocaleString('fr-FR')}</Text>
          </View>
        ))}
        <View style={styles.spacer} />
        <View
          style={[styles.pill, styles.streak]}
          accessible
          accessibilityLabel={t.hud.a11yStreak(village.streak.count, multiplier)}
        >
          <Text style={styles.icon}>{icons.streak}</Text>
          <Text style={[styles.value, styles.streakValue]}>{village.streak.count}</Text>
          <Text style={styles.multiplier}>{t.hud.multiplier(multiplier)}</Text>
        </View>
      </View>
      <View style={styles.row}>
        <Text style={styles.stage} numberOfLines={1}>
          {stage}
        </Text>
        <View style={styles.bar}>
          <ProgressBar value={progress} color={colors.xp} height={8} label={stage} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  spacer: { flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  streak: { backgroundColor: '#FBF0E0', borderColor: '#EBD3AE' },
  icon: { fontSize: font.body },
  value: { fontSize: font.body, fontWeight: '800', color: colors.text },
  streakValue: { color: colors.streakText },
  multiplier: { fontSize: font.small, fontWeight: '700', color: colors.text },
  stage: { fontSize: font.small, fontWeight: '700', color: colors.text },
  bar: { flex: 1 },
});
