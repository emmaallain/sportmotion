import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WORLDS } from '@/game/worlds';
import type { WorldId } from '@/game/worlds';
import { t } from '@/i18n';
import { selectWorld } from '@/state/worldActions';
import { SpriteThumb } from '@/ui/SpriteThumb';
import { Body, Button, Title } from '@/ui/components';
import { colors, font, radius, spacing } from '@/ui/theme';

const THUMBS = {
  city: [
    ['city', 'village_house', [2, 2]],
    ['city', 'orchard', [2, 2]],
    ['city', 'windmill', [2, 2]],
  ],
  athletes: [
    ['site', 'track:3', [11, 5]],
    ['site', 'court:3', [3, 5]],
    ['site', 'flags:1', [3, 3]],
  ],
} as const;

/** Shown once, on installation: which adventure to start with. */
export default function WorldsScreen() {
  const [choice, setChoice] = useState<WorldId | null>(null);
  const start = async () => {
    if (!choice) return;
    await selectWorld(choice);
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.column}>
        <Text style={styles.brand}>{t.appName}</Text>
        <Title style={styles.title}>{t.worlds.chooseTitle}</Title>
        <Body muted style={styles.center}>
          {t.worlds.chooseBody}
        </Body>
        {WORLDS.map((world) => (
          <Pressable
            key={world}
            testID={`world-${world}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: choice === world }}
            accessibilityLabel={`${t.worlds.names[world]}. ${t.worlds.pitch[world]}`}
            onPress={() => setChoice(world)}
            style={[styles.card, choice === world && styles.selected]}
          >
            <View style={styles.thumbs}>
              {THUMBS[world].map(([kind, id, size]) => (
                <SpriteThumb key={id} kind={kind} spriteId={id} size={size} pixels={84} />
              ))}
            </View>
            <Text style={styles.name}>{t.worlds.names[world]}</Text>
            <Body muted>{t.worlds.pitch[world]}</Body>
          </Pressable>
        ))}
        <Button
          testID="world-start"
          label={t.worlds.start}
          disabled={!choice}
          onPress={() => void start()}
        />
        <Body muted style={styles.center}>
          {t.worlds.laterHint}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  column: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  brand: { fontSize: font.title, fontWeight: '800', color: colors.primaryDark },
  title: { fontSize: font.hero, textAlign: 'center' },
  center: { textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  selected: { borderColor: colors.primary, backgroundColor: '#EEF5E8' },
  thumbs: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  name: { fontSize: font.title, fontWeight: '800', color: colors.text },
});
