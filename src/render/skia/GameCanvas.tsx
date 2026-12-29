import { Canvas, Group, Picture } from '@shopify/react-native-skia';
import type { SkPicture } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native';

import { FIELD_H, FIELD_W } from '@/minigames';
import type { GameInput, MiniGame } from '@/minigames';

import { picture } from './renderOps';

export interface GameCanvasProps {
  game: MiniGame;
  /** State created by `game.init`, updated in place while playing. */
  state: unknown;
  running: boolean;
  /** Called about 10 times a second (texts), and once when the attempt is over. */
  onTick: () => void;
  onOver: () => void;
  accessibilityLabel?: string;
}

const MAX_STEP = 1 / 30;

/** Runs a mini-game: clock, touches and drawing. Rules live in `src/minigames`. */
export default function GameCanvas(props: GameCanvasProps) {
  const { game, state, running, accessibilityLabel } = props;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [frame, setFrame] = useState<SkPicture | null>(null);
  const callbacks = useRef(props);
  useEffect(() => {
    callbacks.current = props;
  });

  useEffect(() => {
    let handle = 0;
    let last: number | null = null;
    let sinceTick = 0;
    const old: SkPicture[] = [];
    const render = () => {
      const next = picture(game.draw(state));
      old.push(next);
      setFrame(next);
      // On the web pictures live outside the garbage collector: free all but the last frames.
      // On phones the interface thread may still be drawing them, and they are collected.
      while (old.length > 4) {
        const past = old.shift();
        if (Platform.OS === 'web') past?.dispose();
      }
    };
    const loop = (now: number) => {
      const elapsed = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      for (let left = elapsed; left > 0; left -= MAX_STEP)
        game.update(state, Math.min(left, MAX_STEP));
      render();
      sinceTick += elapsed;
      if (sinceTick > 0.1) {
        sinceTick = 0;
        callbacks.current.onTick();
      }
      if (game.isOver(state)) callbacks.current.onOver();
      else handle = requestAnimationFrame(loop);
    };
    handle = requestAnimationFrame(running ? loop : render);
    return () => cancelAnimationFrame(handle);
  }, [game, state, running]);

  const scale = Math.min(size.w / FIELD_W, size.h / FIELD_H);
  const ox = (size.w - FIELD_W * scale) / 2;
  const oy = (size.h - FIELD_H * scale) / 2;
  const send = (kind: GameInput['kind'], x: number, y: number) => {
    if (running && scale > 0) game.input(state, { kind, x: (x - ox) / scale, y: (y - oy) / scale });
  };

  // Every finger counts (two thumbs in the pool): raw touches on phones, pointers on the web.
  const touches = (kind: GameInput['kind']) => (e: GestureResponderEvent) => {
    for (const touch of e.nativeEvent.changedTouches) send(kind, touch.locationX, touch.locationY);
  };
  const handlers =
    Platform.OS === 'web'
      ? webPointerHandlers(send)
      : {
          onTouchStart: touches('down'),
          onTouchMove: touches('move'),
          onTouchEnd: touches('up'),
        };

  return (
    <View
      style={[styles.fill, { backgroundColor: game.background }]}
      onLayout={(e: LayoutChangeEvent) =>
        setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
      }
    >
      <Canvas style={styles.fill}>
        <Group transform={[{ translateX: ox }, { translateY: oy }, { scale }]}>
          {frame ? <Picture picture={frame} /> : null}
        </Group>
      </Canvas>
      <View
        testID="game-surface"
        accessible
        accessibilityLabel={accessibilityLabel}
        style={[StyleSheet.absoluteFill, styles.surface]}
        {...handlers}
      />
    </View>
  );
}

interface WebPointer {
  clientX: number;
  clientY: number;
  pointerId: number;
  currentTarget: HTMLElement;
  preventDefault: () => void;
}
function webPointerHandlers(send: (kind: GameInput['kind'], x: number, y: number) => void): object {
  const on = (kind: GameInput['kind']) => (e: WebPointer) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (kind === 'down') e.currentTarget.setPointerCapture?.(e.pointerId);
    send(kind, e.clientX - box.left, e.clientY - box.top);
  };
  return { onPointerDown: on('down'), onPointerMove: on('move'), onPointerUp: on('up') };
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // no scrolling or zooming while playing (web only, ignored by native platforms)
  surface: { touchAction: 'none', userSelect: 'none' } as object,
});
