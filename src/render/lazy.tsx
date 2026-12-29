import { Suspense, forwardRef, lazy } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { IsoMapHandle, IsoMapProps } from './skia/IsoMap';
import type { GameCanvasProps } from './skia/GameCanvas';
import { skiaReady } from './skiaReady';

export type { IsoMapHandle, IsoMapProps };
/** `site` ids are written `<site>:<level>`. */
export type ThumbnailKind = 'city' | 'furniture' | 'site';

/**
 * Everything that imports `@shopify/react-native-skia` lives under `render/skia/` and is only
 * reached through dynamic imports: on the web, CanvasKit must be initialised first.
 */
const LazyIsoMap = lazy(async () => {
  await skiaReady;
  return import('./skia/IsoMap');
});

const LazyGameCanvas = lazy(async () => {
  await skiaReady;
  return import('./skia/GameCanvas');
});

/** Playing surface of the mini-games. */
export function GameCanvas(props: GameCanvasProps) {
  return (
    <Suspense
      fallback={
        <View style={[styles.fallback, { backgroundColor: props.game.background }]}>
          <ActivityIndicator color="#FFFFFF" size="large" />
        </View>
      }
    >
      <LazyGameCanvas {...props} />
    </Suspense>
  );
}

export const IsoMap = forwardRef<IsoMapHandle, IsoMapProps>(function IsoMapLoader(props, ref) {
  return (
    <Suspense
      fallback={
        <View style={[styles.fallback, { backgroundColor: props.background ?? '#A9CC8A' }]}>
          <ActivityIndicator color="#FFFFFF" size="large" />
        </View>
      }
    >
      <LazyIsoMap ref={ref} {...props} />
    </Suspense>
  );
});

/** PNG data URI of a sprite, for the shop. Resolves to null when Skia cannot render it. */
export async function spriteThumbnail(
  kind: ThumbnailKind,
  spriteId: string,
  size: readonly [number, number],
): Promise<string | null> {
  try {
    await skiaReady;
    const { renderThumbnail } = await import('./skia/thumbnails');
    return renderThumbnail(kind, spriteId, size);
  } catch {
    return null;
  }
}

const styles = StyleSheet.create({
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
