import React, {useMemo, useRef, useState} from 'react';
import {
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import type {PerfIssue, PerfTheme} from '../types';
import {formatFps, formatMb} from '../types';

type Props = {
  jsFps: number;
  uiFps: number;
  memoryMb: number;
  jankCount: number;
  issue: PerfIssue;
  theme: PerfTheme;
  onPress: () => void;
};

const EDGE = 8;
const TAP_SLOP = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function defaultOrigin(width: number, height: number) {
  const {width: sw, height: sh} = Dimensions.get('window');
  return {
    x: Math.max(EDGE, sw - width - 14),
    y: Math.max(EDGE, sh - height - 28),
  };
}

export function FloatingBubble({
  jsFps,
  uiFps,
  memoryMb,
  jankCount,
  issue,
  theme,
  onPress,
}: Props) {
  const tone = issue.color;
  const tint = issue.tint;

  const sizeRef = useRef({width: 156, height: 88});
  const posRef = useRef(defaultOrigin(156, 88));
  const startRef = useRef({x: 0, y: 0});
  const draggedRef = useRef(false);
  const [position, setPosition] = useState(() => defaultOrigin(156, 88));

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          draggedRef.current = false;
          startRef.current = {...posRef.current};
        },
        onPanResponderMove: (
          _evt: GestureResponderEvent,
          gesture: PanResponderGestureState,
        ) => {
          if (
            Math.abs(gesture.dx) > TAP_SLOP ||
            Math.abs(gesture.dy) > TAP_SLOP
          ) {
            draggedRef.current = true;
          }

          const {width: sw, height: sh} = Dimensions.get('window');
          const {width, height} = sizeRef.current;
          const next = {
            x: clamp(startRef.current.x + gesture.dx, EDGE, sw - width - EDGE),
            y: clamp(startRef.current.y + gesture.dy, EDGE, sh - height - EDGE),
          };
          posRef.current = next;
          setPosition(next);
        },
        onPanResponderRelease: () => {
          if (!draggedRef.current) {
            onPress();
          }
        },
        onPanResponderTerminate: () => {
          draggedRef.current = false;
        },
      }),
    [onPress],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    const prev = sizeRef.current;
    sizeRef.current = {width, height};

    if (
      Math.abs(prev.width - width) < 1 &&
      Math.abs(prev.height - height) < 1
    ) {
      return;
    }

    const {width: sw, height: sh} = Dimensions.get('window');
    const next = {
      x: clamp(posRef.current.x, EDGE, sw - width - EDGE),
      y: clamp(posRef.current.y, EDGE, sh - height - EDGE),
    };
    posRef.current = next;
    setPosition(next);
  };

  return (
    <View
      onLayout={onLayout}
      {...panResponder.panHandlers}
      style={[
        styles.bubble,
        {
          left: position.x,
          top: position.y,
          backgroundColor: tint,
          borderColor: tone,
          shadowColor: tone,
        },
      ]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, {color: tone}]}>{issue.label}</Text>
        <View style={[styles.pulse, {backgroundColor: tone}]} />
      </View>
      <Text style={[styles.detail, {color: theme.text}]} numberOfLines={2}>
        {issue.detail}
      </Text>
      <Text style={[styles.line, {color: theme.text}]}>
        JS {formatFps(jsFps)} · UI {formatFps(uiFps)}
      </Text>
      <Text style={[styles.sub, {color: theme.muted}]}>
        {formatMb(memoryMb)} · jank {jankCount}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    minWidth: 156,
    maxWidth: 220,
    borderRadius: 18,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: {width: 0, height: 8},
    elevation: 12,
    zIndex: 9999,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  detail: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  line: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sub: {
    marginTop: 2,
    fontSize: 11,
  },
});
