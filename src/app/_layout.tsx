import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { syncHealth } from '@/activity/healthSync';
import { syncStrava } from '@/activity/stravaSync';
import { AudioManager } from '@/audio/AudioManager';
import { hydrateWorlds, refreshActiveDay } from '@/state/worldActions';
import { useWorlds } from '@/state/worldStore';
import { GameEffects } from '@/ui/GameEffects';
import { Overlays } from '@/ui/Overlays';
import { VillageEffects } from '@/ui/athletes/VillageEffects';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  const hydrated = useWorlds((s) => s.hydrated);

  useEffect(() => {
    void hydrateWorlds();
  }, []);

  // Pull steps and workouts from Apple Health / Health Connect, and today's Strava
  // activities, once the game is loaded.
  useEffect(() => {
    if (!hydrated) return;
    void syncHealth();
    void syncStrava();
  }, [hydrated]);

  // The day can change while the app is open or in the background.
  useEffect(() => {
    const timer = setInterval(refreshActiveDay, 60_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshActiveDay();
      void syncHealth();
      void syncStrava();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {hydrated ? (
          <>
            {/* No `presentation: 'modal'`: on iOS it would cover the messages and celebrations. */}
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
              <Stack.Screen name="shop" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="interior/[id]" />
              <Stack.Screen name="worlds" options={{ animation: 'fade' }} />
              <Stack.Screen name="country" options={{ animation: 'fade' }} />
              <Stack.Screen name="sites" options={{ animation: 'slide_from_bottom' }} />
              <Stack.Screen name="games" options={{ gestureEnabled: false }} />
            </Stack>
            <AudioManager />
            <GameEffects />
            <VillageEffects />
            <Overlays />
          </>
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
