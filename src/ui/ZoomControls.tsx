import type { RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import type { IsoMapHandle } from '@/render/lazy';

import { TOUCH, colors, spacing } from './theme';

function ZoomButton({
  glyph,
  label,
  onPress,
}: {
  glyph: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.button}
    >
      <Text style={styles.glyph}>{glyph}</Text>
    </Pressable>
  );
}

/** Zoom in, zoom out and recenter, for people who cannot pinch. */
export function ZoomControls({ map }: { map: RefObject<IsoMapHandle | null> }) {
  const zoomIn = () => map.current?.zoomBy(1.35);
  const zoomOut = () => map.current?.zoomBy(1 / 1.35);
  const recenter = () => map.current?.recenter();
  return (
    <View style={styles.column} pointerEvents="box-none">
      <ZoomButton glyph="＋" label={t.city.zoomIn} onPress={zoomIn} />
      <ZoomButton glyph="－" label={t.city.zoomOut} onPress={zoomOut} />
      <ZoomButton glyph="⌖" label={t.city.recenter} onPress={recenter} />
    </View>
  );
}

const styles = StyleSheet.create({
  column: { position: 'absolute', right: spacing.md, top: spacing.md, gap: spacing.sm },
  button: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 20, fontWeight: '700', color: colors.text },
});
