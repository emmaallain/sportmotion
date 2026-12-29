import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playSfx } from '@/audio';
import {
  ATTEMPTS_PER_GAME,
  athletesDay,
  canRecover,
  gameAssist,
  gameSilver,
  gamesEarned,
  gamesLeft,
  siteLevel,
} from '@/game/athletes';
import { evaluateDay } from '@/game/economy';
import { t } from '@/i18n';
import { GAMES } from '@/minigames';
import type { Hud, PlayableId } from '@/minigames';
import { GameCanvas } from '@/render/lazy';
import { useAthletes } from '@/state/athletesStore';
import { useSettings } from '@/state/settingsStore';
import { VillageHud } from '@/ui/athletes/VillageHud';
import { GAME_ICONS, MEDAL_ICONS } from '@/ui/athletes/common';
import { useEveningOpen } from '@/ui/athletes/useEvening';
import { Body, Button, Card, Title } from '@/ui/components';
import { colors, font, radius, spacing } from '@/ui/theme';

const copy = t.athletes.games;

/** One attempt, full screen. */
function Attempt({
  id,
  onDone,
  onQuit,
}: {
  id: PlayableId;
  onDone: (score: number) => void;
  onQuit: () => void;
}) {
  const game = GAMES[id];
  const [state] = useState(() => {
    const { village } = useAthletes.getState();
    return game.init({
      rand: Math.random,
      assist: id === 'recovery' ? 0 : gameAssist(village, id),
      level: Math.max(1, siteLevel(village, id === 'basketball' ? 'court' : 'golf')),
    });
  });
  const [hud, setHud] = useState<Hud>(() => game.hud(state));
  const [over, setOver] = useState(false);
  const finish = useCallback(() => setOver(true), []);

  // a short pause on the last image before the result
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => onDone(game.score(state)), 600);
    return () => clearTimeout(timer);
  }, [over, game, state, onDone]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: game.background }]}>
      <View style={styles.gameBar}>
        <Text style={styles.gameValue} testID="game-value">
          {copy.units[hud.unit](hud.value)}
        </Text>
        {hud.timeLeft !== undefined ? (
          <Text style={styles.gameValue}>{Math.ceil(hud.timeLeft)} s</Text>
        ) : null}
        <Button
          small
          variant="secondary"
          testID="game-quit"
          label={copy.quit}
          accessibilityHint={id === 'recovery' ? undefined : copy.quitHint}
          onPress={onQuit}
        />
      </View>
      <GameCanvas
        game={game}
        state={state}
        running={!over}
        onTick={() => setHud(game.hud(state))}
        onOver={finish}
        accessibilityLabel={copy.how[id]}
      />
      {/* fixed height: the playing field never jumps when a hint comes and goes */}
      <View style={styles.hint}>
        <Text style={styles.hintText} accessibilityLiveRegion="polite">
          {hud.hint ? copy.hints[hud.hint] : ' '}
        </Text>
      </View>
    </SafeAreaView>
  );
}

export default function GamesScreen() {
  const village = useAthletes((s) => s.village);
  const today = useAthletes((s) => s.today);
  const dispatch = useAthletes((s) => s.dispatch);
  const opening = useSettings((s) => s.gamesHour);
  const open = useEveningOpen();
  const [playing, setPlaying] = useState<PlayableId | null>(null);
  const [last, setLast] = useState<number | null>(null);

  const day = athletesDay(village, today);
  const evaluation = evaluateDay(day.activities);
  const left = gamesLeft(village, today);
  const current = day.current;

  const start = () => {
    if (!current || !dispatch({ type: 'start_attempt' }).ok) return;
    setLast(null);
    setPlaying(current.game);
  };
  const done = useCallback(
    (score: number) => {
      const game = playing;
      setPlaying(null);
      if (game === 'recovery') {
        dispatch({ type: 'recover' });
        return;
      }
      dispatch({ type: 'end_attempt', score });
      setLast(Math.round(score));
      if (gameSilver(score) > 0) playSfx('quest');
    },
    [dispatch, playing],
  );

  if (playing) {
    return <Attempt id={playing} onDone={done} onQuit={() => setPlaying(null)} />;
  }

  const attemptsLeft = current ? ATTEMPTS_PER_GAME - current.attempts : 0;
  const assist = current ? Math.round(gameAssist(village, current.game) * 100) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <VillageHud />
      <ScrollView contentContainerStyle={styles.column}>
        <View style={styles.header}>
          <Title style={styles.flex}>🌙 {copy.title}</Title>
          <Button
            small
            variant="ghost"
            testID="games-close"
            label={t.common.close}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        </View>

        {!open ? (
          <Card>
            <Text style={styles.strong}>{copy.opensAt(opening)}</Text>
            <Body muted>{copy.earned(gamesEarned(evaluation))}</Body>
            <Body muted>{copy.more}</Body>
          </Card>
        ) : canRecover(village, today) ? (
          <Card>
            <Text style={styles.strong}>
              {GAME_ICONS.recovery} {copy.recoverTitle}
            </Text>
            <Body>{copy.recoverBody}</Body>
            <Body muted>{copy.how.recovery}</Body>
            <Button
              testID="start-recovery"
              label={copy.playNamed(copy.names.recovery ?? '')}
              onPress={() => setPlaying('recovery')}
            />
          </Card>
        ) : current ? (
          <Card>
            <Text style={styles.gameName}>
              {GAME_ICONS[current.game]} {copy.names[current.game]}
            </Text>
            <Body>{copy.how[current.game]}</Body>
            {assist > 0 ? <Text style={styles.assist}>{copy.assist(assist)}</Text> : null}
            {last !== null ? (
              <Text style={styles.score} testID="last-score">
                {copy.lastScore(last)}
              </Text>
            ) : null}
            {current.attempts > 0 ? <Body>{copy.best(current.best)}</Body> : null}
            <Body muted>{copy.thresholds}</Body>
            {attemptsLeft > 0 ? (
              <Button
                testID="start-attempt"
                variant={current.attempts > 0 && current.best >= 80 ? 'secondary' : 'primary'}
                label={`${current.attempts > 0 ? copy.retry : copy.play} — ${copy.attempts(attemptsLeft)}`}
                onPress={start}
              />
            ) : null}
            {current.attempts > 0 ? (
              <Button
                testID="finish-game"
                variant={attemptsLeft > 0 && current.best < 80 ? 'secondary' : 'primary'}
                label={copy.keep(gameSilver(current.best))}
                onPress={() => {
                  setLast(null);
                  dispatch({ type: 'finish_game' });
                }}
              />
            ) : null}
          </Card>
        ) : day.offer ? (
          <>
            <Text style={styles.strong}>{copy.choose}</Text>
            {day.offer.map((id) => (
              <Pressable
                key={id}
                testID={`offer-${id}`}
                accessibilityRole="button"
                accessibilityLabel={`${copy.playNamed(copy.names[id] ?? '')}. ${copy.how[id]}`}
                onPress={() => dispatch({ type: 'choose_game', game: id })}
                style={styles.offer}
              >
                <Text style={styles.offerIcon}>{GAME_ICONS[id]}</Text>
                <View style={styles.flex}>
                  <Text style={styles.gameName}>{copy.names[id]}</Text>
                  <Body muted>{copy.how[id]}</Body>
                </View>
              </Pressable>
            ))}
          </>
        ) : left > 0 ? (
          <Card>
            <Text style={styles.strong}>{copy.earned(left)}</Text>
            <Button
              testID="draw-games"
              label={copy.draw}
              onPress={() => dispatch({ type: 'draw_games' })}
            />
          </Card>
        ) : day.played.length > 0 || day.recovered ? (
          <Card>
            <Text style={styles.strong}>{copy.over}</Text>
          </Card>
        ) : (
          <Card>
            <Text style={styles.strong}>
              {copy.needSteps(evaluation.quests.walk.goal - evaluation.quests.walk.progress)}
            </Text>
            <Body muted>{copy.more}</Body>
          </Card>
        )}

        {day.played.length > 0 ? (
          <Card>
            <Text style={styles.strong}>{copy.playedTitle}</Text>
            {day.played.map((p, i) => (
              <View key={i} style={styles.played}>
                <Text style={[styles.flex, styles.playedName]}>
                  {GAME_ICONS[p.game]} {copy.names[p.game]}
                </Text>
                <Body muted>{p.score} / 100</Body>
                <Text style={styles.playedName}>
                  {p.silver > 0 ? `+${p.silver} ${MEDAL_ICONS.silver}` : '—'}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  column: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  strong: { fontSize: font.label, fontWeight: '800', color: colors.text },
  gameName: { fontSize: font.title, fontWeight: '800', color: colors.text },
  score: { fontSize: font.hero, fontWeight: '800', color: colors.primaryDark },
  assist: { fontSize: font.body, fontWeight: '700', color: colors.primaryDark },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  offerIcon: { fontSize: 40 },
  played: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  playedName: { fontSize: font.body, fontWeight: '700', color: colors.text },
  gameBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  gameValue: { fontSize: font.title, fontWeight: '800', color: colors.text },
  hint: { height: 52, justifyContent: 'center', backgroundColor: colors.surface },
  hintText: { fontSize: font.label, fontWeight: '800', color: colors.text, textAlign: 'center' },
});
