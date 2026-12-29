import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { isNextPauseFree, otherWorld } from '@/game/worlds';
import { t } from '@/i18n';
import { currentDayKey } from '@/state/clock';
import { useUi } from '@/state/uiStore';
import { canSwitchNow, switchActiveWorld } from '@/state/worldActions';
import { useActiveWorld, useWorlds } from '@/state/worldStore';

import { Body, Button, Card } from './components';
import { ConfirmDialog } from './dialogs';
import { colors, font } from './theme';

/** Profile card that moves to the other adventure, once a day at most. */
export function WorldCard() {
  const world = useActiveWorld();
  const worlds = useWorlds((s) => s.worlds);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = t.worlds.names[otherWorld(world)];
  // re-read on every render: the day may have changed since the last switch
  const allowed = canSwitchNow();

  const confirm = async () => {
    setAsking(false);
    setBusy(true);
    const outcome = await switchActiveWorld();
    setBusy(false);
    const toast = useUi.getState().pushToast;
    if (outcome === 'switched') {
      toast(t.worlds.switched(target), 'success');
      router.replace('/');
    } else toast(outcome === 'tomorrow' ? t.worlds.tomorrow : t.worlds.network, 'warning');
  };

  return (
    <Card>
      <Text style={styles.title}>🌍 {t.worlds.settingsTitle}</Text>
      <Body>{t.worlds.current(t.worlds.names[world])}</Body>
      {allowed ? null : <Body muted>{t.worlds.tomorrow}</Body>}
      <Button
        testID="switch-world"
        variant="secondary"
        label={t.worlds.change(target)}
        disabled={!allowed || busy}
        onPress={() => setAsking(true)}
      />
      <ConfirmDialog
        visible={asking}
        title={t.worlds.changeTitle(target)}
        body={
          isNextPauseFree(worlds, currentDayKey())
            ? t.worlds.changeBody
            : `${t.worlds.changeBody}\n\n${t.worlds.notFree}`
        }
        onCancel={() => setAsking(false)}
        onConfirm={() => void confirm()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.label, fontWeight: '800', color: colors.text },
});
