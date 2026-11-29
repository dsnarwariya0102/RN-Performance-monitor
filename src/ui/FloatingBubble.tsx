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
import type {PerfIssue, PerfTheme, Severity} from '../types';
import {colorForIssue, formatFps, formatMb} from '../types';

type Props = {
  jsFps: number;
  uiFps: number;
  memoryMb: number;
  jankCount: number;
  /** Existing overall severity from FPS/memory helpers. */
  severity: Severity;
  /** Plain-English cause diagnosis. */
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
  severity,
  issue,
  theme,
  onPress,
}: Props) {
  // Keep previous severity coloring, and enrich with cause-specific color when useful.
  const tone =
    issue.cause === 'ok'
      ? severity === 'good'
        ? theme.good
        : severity === 'warn'
          ? theme.warn
          : theme.bad
      : colorForIssue(issue, theme);

  const sizeRef = useRef({width: 160, height: 92});
  const posRef = useRef(defaultOrigin(160, 92));
  const startRef = useRef({x: 0, y: 0});
  const draggedRef = useRef(false);
  const [position, setPosition] = useState(() => defaultOrigin(160, 92));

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
          backgroundColor: theme.card,
          borderColor: tone,
        },
      ]}>
      <View style={[styles.pulse, {backgroundColor: tone}]} />
      <Text style={[styles.badge, {color: tone}]}>{issue.badge}</Text>
      <Text style={[styles.line, {color: theme.text}]}>
        JS {formatFps(jsFps)} · UI {formatFps(uiFps || jsFps)}
      </Text>
      <Text style={[styles.sub, {color: theme.muted}]} numberOfLines={2}>
        {issue.title}
      </Text>
      <Text style={[styles.meta, {color: theme.muted}]}>
        {formatMb(memoryMb)} · jank {jankCount}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    minWidth: 156,
    maxWidth: 210,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 8},
    elevation: 10,
    zIndex: 9999,
  },
  pulse: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  line: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sub: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  },
  meta: {
    marginTop: 3,
    fontSize: 10,
  },
});
