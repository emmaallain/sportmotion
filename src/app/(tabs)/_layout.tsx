import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';
import { useGame } from '@/state/gameStore';
import { useUi } from '@/state/uiStore';
import { useWorlds } from '@/state/worldStore';
import { colors, font, icons } from '@/ui/theme';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  // an explicit height replaces the automatic one: leave room for the iPhone home indicator
  const insets = useSafeAreaInsets();
  const onboardingDone = useGame((s) => s.game.onboardingDone);
  const chestReady = useGame((s) => s.game.days[s.today]?.chest === 'ready');
  const tutorial = useUi((s) => s.tutorial);
  const chosen = useWorlds((s) => s.worlds.active);
  const delegations = useAthletes((s) => s.village.delegations.length);
  if (chosen === null) return <Redirect href="/worlds" />;
  const inCity = chosen === 'city';
  if (!inCity && delegations === 0) return <Redirect href="/country" />;
  // The guided placement of the first house happens on the city tab, before onboarding ends.
  if (inCity && !onboardingDone && tutorial === null) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDark,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
        },
        tabBarLabelStyle: { fontSize: font.small - 1, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: inCity ? t.tabs.city : t.athletes.tab,
          tabBarIcon: icon(inCity ? icons.tabs.city : '🏟️'),
        }}
      />
      <Tabs.Screen
        name="quests"
        options={{
          title: t.tabs.quests,
          tabBarIcon: icon(icons.tabs.quests),
          tabBarBadge: inCity && chestReady ? icons.chest : undefined,
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{ title: t.tabs.activities, tabBarIcon: icon(icons.tabs.activities) }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: t.tabs.progress, tabBarIcon: icon(icons.tabs.progress) }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t.tabs.profile, tabBarIcon: icon(icons.tabs.profile) }}
      />
    </Tabs>
  );
}
