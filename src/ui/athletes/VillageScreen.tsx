import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';

import { gamesLeft, getSite } from '@/game/athletes';
import type { SiteId } from '@/game/athletes';
import { t } from '@/i18n';
import { IsoMap } from '@/render/lazy';
import type { IsoMapHandle } from '@/render/lazy';
import { selectionOps } from '@/render/scene';
import { PARCELS, VILLAGE_VIEW, athletesOps, buildVillageScene, siteAt } from '@/render/village';
import { useAthletes } from '@/state/athletesStore';

import { Screen } from '../Screen';
import { ZoomControls } from '../ZoomControls';
import { Button } from '../components';
import { colors, spacing } from '../theme';
import { SiteDetails } from './SiteDetails';
import { useEveningOpen } from './useEvening';

/** Clock of the walking athletes, stopped off screen and with reduced motion. */
function useWalk(running: boolean): number {
  const [time, setTime] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setStill)
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!running || still) return;
    const timer = setInterval(() => setTime((v) => v + 0.08), 80);
    return () => clearInterval(timer);
  }, [running, still]);
  return time;
}

export function VillageScreen() {
  const village = useAthletes((s) => s.village);
  const today = useAthletes((s) => s.today);
  const map = useRef<IsoMapHandle>(null);
  const [selected, setSelected] = useState<SiteId | null>(null);
  const [pulse, setPulse] = useState<{ x: number; y: number; key: number } | null>(null);
  const time = useWalk(useIsFocused());
  const open = useEveningOpen();
  const left = gamesLeft(village, today);

  const scene = useMemo(() => buildVillageScene(village), [village]);
  const parcel = selected ? PARCELS[selected] : null;
  const def = selected ? getSite(selected) : undefined;
  const overlay = useMemo(
    () => [
      ...(parcel ? selectionOps(parcel.x, parcel.y, parcel.w, parcel.h) : []),
      ...athletesOps(village, time),
    ],
    [parcel, village, time],
  );

  const onTapTile = useCallback((x: number, y: number) => {
    const site = siteAt(x, y, useAthletes.getState().village);
    setSelected((current) => (site === current ? null : site));
  }, []);

  // ripple on a site that has just been opened, built or improved
  const level = selected ? village.sites[selected] : undefined;
  const previous = useRef({ selected, level });
  useEffect(() => {
    const before = previous.current;
    previous.current = { selected, level };
    if (parcel && before.selected === selected && before.level !== level) {
      setPulse({ x: parcel.x + parcel.w / 2, y: parcel.y + parcel.h / 2, key: Date.now() });
    }
  }, [selected, level, parcel]);

  return (
    <Screen scroll={false}>
      <View style={styles.fill}>
        <IsoMap
          ref={map}
          scene={scene}
          overlay={overlay}
          view={VILLAGE_VIEW}
          onTapTile={onTapTile}
          pulse={pulse}
          accessibilityLabel={t.athletes.village.mapLabel}
          testID="village-map"
        />
        <ZoomControls map={map} />
      </View>
      <View style={styles.bar}>
        {def ? (
          <View style={styles.details} testID="site-panel">
            <SiteDetails def={def} />
            <Button
              small
              variant="ghost"
              label={t.common.close}
              onPress={() => setSelected(null)}
              style={styles.close}
            />
          </View>
        ) : (
          <View style={styles.actions}>
            <Button
              testID="open-sites"
              icon="🏟️"
              label={t.athletes.village.sites}
              variant={open && left > 0 ? 'secondary' : 'primary'}
              onPress={() => router.push('/sites')}
              style={styles.flex}
            />
            <Button
              testID="open-games"
              icon="🌙"
              label={
                open && left > 0 ? t.athletes.village.gamesReady(left) : t.athletes.village.games
              }
              variant={open && left > 0 ? 'primary' : 'secondary'}
              onPress={() => router.push('/games')}
              style={styles.flex}
            />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  details: { flexDirection: 'row' },
  close: { alignSelf: 'flex-start' },
});
