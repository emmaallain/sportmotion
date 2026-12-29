import { StyleSheet, Text, View } from 'react-native';

import type { QuestId, QuestProgress } from '@/game/economy';
import { t } from '@/i18n';

import { Body, Card, ProgressBar } from './components';
import { colors, font, icons, spacing } from './theme';

const GOALS: Record<QuestId, string> = {
  walk: t.quests.walkGoal,
  sport: t.quests.sportGoal,
  stretch: t.quests.stretchGoal,
};

/** One of the three daily quests; the reward depends on the world. */
export function QuestCard({
  id,
  quest,
  reward,
}: {
  id: QuestId;
  quest: QuestProgress;
  reward: string;
}) {
  const format = id === 'walk' ? t.common.steps : t.common.minutes;
  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.icon}>{icons.quests[id]}</Text>
        <View style={styles.flex}>
          <Text style={styles.name}>{t.quests[id]}</Text>
          <Body muted>{GOALS[id]}</Body>
        </View>
        <Text style={[styles.reward, quest.done && styles.done]}>
          {quest.done ? `${icons.check} ${t.quests.done}` : reward}
        </Text>
      </View>
      <ProgressBar
        value={quest.progress / quest.goal}
        color={quest.done ? colors.success : colors.accent}
        label={t.quests[id]}
      />
      <Body muted testID={`quest-${id}-progress`}>
        {format(quest.progress)} / {format(quest.goal)}
      </Body>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { fontSize: 30 },
  name: { fontSize: font.label, fontWeight: '700', color: colors.text },
  reward: { fontSize: font.body, fontWeight: '700', color: colors.pulse },
  done: { color: colors.success },
});
