import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COUNTRIES, flagEmoji } from '@/game/athletes';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';
import { useUi } from '@/state/uiStore';
import { Body, Button, Title } from '@/ui/components';
import { colors, font, radius, spacing } from '@/ui/theme';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** First step of the athletes' village: the delegation that moves in first. */
export default function CountryScreen() {
  const dispatch = useAthletes((s) => s.dispatch);
  const [search, setSearch] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const countries = useMemo(
    () =>
      COUNTRIES.map((c) => ({ code: c.code, name: t.athletes.countries[c.code] ?? c.code }))
        .filter((c) => plain(c.name).includes(plain(search.trim())))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [search],
  );

  const confirm = () => {
    if (!code || !dispatch({ type: 'choose_country', code }).ok) return;
    useUi.getState().pushToast(t.athletes.country.welcome, 'info');
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.column}>
        <Title>{t.athletes.country.title}</Title>
        <Body muted>{t.athletes.country.body}</Body>
        <TextInput
          testID="country-search"
          accessibilityLabel={t.athletes.country.search}
          placeholder={t.athletes.country.search}
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
          style={styles.input}
        />
        <FlatList
          data={countries}
          keyExtractor={(c) => c.code}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={styles.list}
          contentContainerStyle={styles.items}
          ListEmptyComponent={<Body muted>{t.athletes.country.none}</Body>}
          renderItem={({ item }) => (
            <Pressable
              testID={`country-${item.code}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: item.code === code }}
              accessibilityLabel={item.name}
              onPress={() => {
                Keyboard.dismiss(); // uncovers the confirm button
                setCode(item.code);
              }}
              style={[styles.item, item.code === code && styles.selected]}
            >
              <Text style={styles.flag}>{flagEmoji(item.code)}</Text>
              <Text style={styles.name}>{item.name}</Text>
            </Pressable>
          )}
        />
        <Button
          testID="country-confirm"
          label={
            code ? t.athletes.country.confirm(t.athletes.countries[code] ?? code) : t.common.confirm
          }
          disabled={!code}
          onPress={confirm}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    fontSize: font.label,
    color: colors.text,
    backgroundColor: '#FFFFFF',
  },
  list: { flex: 1 },
  items: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: '#E6F0DF' },
  flag: { fontSize: 26 },
  name: { fontSize: font.label, fontWeight: '700', color: colors.text },
});
