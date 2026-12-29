import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  DAILY_BRONZE_CAP,
  QUEST_BRONZE,
  QUEST_SILVER,
  athletesDay,
  canRecover,
  dayMedals,
  gamesEarned,
  gamesLeft,
  siteLevel,
} from '@/game/athletes';
import { daysToNextMultiplier, evaluateDay } from '@/game/economy';
import type { QuestId } from '@/game/economy';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';
import { useSettings } from '@/state/settingsStore';

import { QuestCard } from '../QuestCard';
import { Screen } from '../Screen';
import { Body, Button, Card, ProgressBar, Title } from '../components';
import { colors, font, icons, spacing } from '../theme';
import { useCountdown } from '../useCountdown';
import { MEDAL_ICONS } from './common';
import { useEveningOpen } from './useEvening';

const QUESTS: readonly QuestId[] = ['walk', 'sport', 'stretch'];

export function VillageQuests() {
  const village = useAthletes((s) => s.village);
  const today = useAthletes((s) => s.today);
  const opening = useSettings((s) => s.gamesHour);
  const open = useEveningOpen();
  const countdown = useCountdown();

  const day = athletesDay(village, today);
  const evaluation = evaluateDay(day.activities);
  const base = dayMedals(evaluation, siteLevel(village, 'restaurant'));
  const done = QUESTS.filter((q) => evaluation.quests[q].done).length;
  const left = gamesLeft(village, today);
  const next = daysToNextMultiplier(village.streak.count);
  const recovery = open && canRecover(village, today);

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
          reward={`+${QUEST_BRONZE[id]} ${MEDAL_ICONS.bronze} +${QUEST_SILVER} ${MEDAL_ICONS.silver}`}
        />
      ))}

      <Card style={evaluation.fullDay ? styles.bonus : undefined}>
        <Text style={styles.strong}>
          {MEDAL_ICONS.gold} {t.athletes.quests.bonusTitle}
        </Text>
        <Body muted>{t.athletes.quests.bonusBody}</Body>
        <ProgressBar value={done / 3} color={colors.streak} label={t.athletes.quests.bonusTitle} />
        <Body muted>{t.quests.bonusProgress(done)}</Body>
      </Card>

      <Card>
        <Text style={styles.strong}>🌙 {t.athletes.quests.evening}</Text>
        <Body>{t.athletes.games.earned(gamesEarned(evaluation))}</Body>
        <Body muted>{open ? t.athletes.games.more : t.athletes.games.opensAt(opening)}</Body>
        {open && (left > 0 || recovery) ? (
          <Button
            testID="quests-games"
            label={t.athletes.games.title}
            onPress={() => router.push('/games')}
          />
        ) : null}
      </Card>

      <Card>
        <Text style={styles.strong}>
          {icons.streak} {t.quests.streakTitle} — {t.quests.streakDays(village.streak.count)}
        </Text>
        <Body>{t.quests.multiplierToday(t.hud.multiplier(day.multiplier))}</Body>
        <Body muted>
          {next
            ? t.quests.nextTier(next.days, t.hud.multiplier(next.multiplier))
            : t.quests.topTier}
        </Body>
        <Body muted>{t.athletes.quests.streakGold}</Body>
        <Body>
          {icons.joker} {t.quests.jokers(village.streak.jokers)}
        </Body>
        <Body muted>{t.quests.jokersHint}</Body>
      </Card>

      <Card>
        <Text style={styles.strong}>{t.athletes.quests.today}</Text>
        <ProgressBar
          value={base.bronze / DAILY_BRONZE_CAP}
          color={colors.accent}
          label={t.athletes.quests.today}
        />
        <Body muted>
          {base.bronze} / {DAILY_BRONZE_CAP} {MEDAL_ICONS.bronze}
        </Body>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bonus: { borderColor: colors.streak },
  strong: { fontSize: font.label, fontWeight: '700', color: colors.text, gap: spacing.sm },
});
