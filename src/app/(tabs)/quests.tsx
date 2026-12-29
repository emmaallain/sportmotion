import { StyleSheet, Text, View } from 'react-native';

import { DAILY_BASE_PULSE_CAP, daysToNextMultiplier, multiplierForStreak } from '@/game/economy';
import type { QuestId } from '@/game/economy';
import { selectToday } from '@/game/engine';
import { t } from '@/i18n';
import { useGame } from '@/state/gameStore';
import { useActiveWorld } from '@/state/worldStore';
import { QuestCard } from '@/ui/QuestCard';
import { Screen } from '@/ui/Screen';
import { VillageQuests } from '@/ui/athletes/VillageQuests';
import { Body, Button, Card, ProgressBar, Title } from '@/ui/components';
import { colors, font, icons, spacing } from '@/ui/theme';
import { useCountdown } from '@/ui/useCountdown';

const QUESTS: readonly QuestId[] = ['walk', 'sport', 'stretch'];

function CityQuests() {
  const game = useGame((s) => s.game);
  const today = useGame((s) => s.today);
  const dispatch = useGame((s) => s.dispatch);
  const countdown = useCountdown();

  const { record, evaluation } = selectToday(game, today);
  const doneCount = QUESTS.filter((q) => evaluation.quests[q].done).length;
  const streak = game.streak;
  const nextTier = daysToNextMultiplier(streak.count);
  const formatMultiplier = t.hud.multiplier;

  return (
    <Screen>
      <View>
        <Title>{t.quests.title}</Title>
        <Body muted>{t.quests.resetIn(countdown)}</Body>
      </View>

      {QUESTS.map((id) => (
        <QuestCard
          key={id}
          id={id}
          quest={evaluation.quests[id]}
          reward={t.quests.reward(evaluation.quests[id].reward)}
        />
      ))}

      <Card style={evaluation.fullDay ? styles.bonusDone : undefined}>
        <View style={styles.questHeader}>
          <Text style={styles.questIcon}>{icons.chest}</Text>
          <View style={styles.flex}>
            <Text style={styles.questName}>{t.quests.bonusTitle}</Text>
            <Body muted>{t.quests.bonusBody}</Body>
          </View>
        </View>
        <ProgressBar value={doneCount / 3} color={colors.streak} label={t.quests.bonusTitle} />
        <Body muted>{t.quests.bonusProgress(doneCount)}</Body>
        {record.chest === 'ready' ? (
          <Button
            testID="open-chest"
            icon={icons.chest}
            label={t.quests.chestReady}
            onPress={() => dispatch({ type: 'open_chest' })}
          />
        ) : null}
        {record.chest === 'opened' ? (
          <Body style={styles.opened}>
            {icons.check} {t.quests.chestOpened}
          </Body>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.questName}>
          {icons.streak} {t.quests.streakTitle} — {t.quests.streakDays(streak.count)}
        </Text>
        <Body>{t.quests.multiplierToday(formatMultiplier(record.multiplier))}</Body>
        <Body muted>
          {nextTier
            ? t.quests.nextTier(nextTier.days, formatMultiplier(nextTier.multiplier))
            : t.quests.topTier}
        </Body>
        {multiplierForStreak(streak.count) > record.multiplier ? (
          <Body style={styles.opened}>
            {t.hud.multiplier(multiplierForStreak(streak.count))} dès demain
          </Body>
        ) : null}
        <View style={styles.divider} />
        <Body>
          {icons.joker} {t.quests.jokers(streak.jokers)}
        </Body>
        <Body muted>{t.quests.jokersHint}</Body>
        <Body muted style={styles.italic}>
          {t.quests.restIsSport}
        </Body>
      </Card>

      <Card>
        <Text style={styles.questName}>{t.quests.todayGains}</Text>
        <ProgressBar
          value={evaluation.basePulses / DAILY_BASE_PULSE_CAP}
          color={colors.pulse}
          label={t.quests.todayGains}
        />
        <Body muted>{t.quests.basePulses(evaluation.basePulses, DAILY_BASE_PULSE_CAP)}</Body>
        {evaluation.capped.pulses ? <Body style={styles.opened}>{t.quests.capReached}</Body> : null}
        <View style={styles.divider} />
        <Body muted>
          {t.quests.extraTitle} : {t.quests.extraBody}
        </Body>
      </Card>
    </Screen>
  );
}

export default function QuestsScreen() {
  return useActiveWorld() === 'athletes' ? <VillageQuests /> : <CityQuests />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  questHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  questIcon: { fontSize: 30 },
  questName: { fontSize: font.label, fontWeight: '700', color: colors.text },
  bonusDone: { borderColor: colors.streak },
  opened: { color: colors.primaryDark, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  italic: { fontStyle: 'italic' },
});
