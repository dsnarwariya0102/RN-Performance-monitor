import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {PerfTheme, Severity} from '../types';
import {formatFps, formatMb} from '../types';

type Props = {
  jsFps: number;
  uiFps: number;
  memoryMb: number;
  jankCount: number;
  severity: Severity;
  theme: PerfTheme;
  onPress: () => void;
};

export function FloatingBubble({
  jsFps,
  uiFps,
  memoryMb,
  jankCount,
  severity,
  theme,
  onPress,
}: Props) {
  const tone =
    severity === 'good' ? theme.good : severity === 'warn' ? theme.warn : theme.bad;

  return (
    <Pressable
      onPress={onPress}
      style={[styles.bubble, {backgroundColor: theme.card, borderColor: tone}]}>
      <View style={[styles.pulse, {backgroundColor: tone}]} />
      <Text style={[styles.title, {color: theme.text}]}>PERF</Text>
      <Text style={[styles.line, {color: theme.text}]}>
        JS {formatFps(jsFps)} · UI {formatFps(uiFps || jsFps)}
      </Text>
      <Text style={[styles.sub, {color: theme.muted}]}>
        {formatMb(memoryMb)} · jank {jankCount}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    right: 14,
    bottom: 28,
    minWidth: 132,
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
  title: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  line: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sub: {
    marginTop: 2,
    fontSize: 11,
  },
});
