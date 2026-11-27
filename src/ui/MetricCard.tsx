import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {PerfTheme, Severity} from '../types';

type Props = {
  label: string;
  value: string;
  hint?: string;
  severity: Severity;
  theme: PerfTheme;
};

export function MetricCard({label, value, hint, severity, theme}: Props) {
  const tone =
    severity === 'good' ? theme.good : severity === 'warn' ? theme.warn : theme.bad;

  return (
    <View style={[styles.card, {backgroundColor: theme.card, borderColor: theme.border}]}>
      <View style={styles.row}>
        <Text style={[styles.label, {color: theme.muted}]}>{label}</Text>
        <View style={[styles.dot, {backgroundColor: tone}]} />
      </View>
      <Text style={[styles.value, {color: theme.text}]}>{value}</Text>
      {hint ? <Text style={[styles.hint, {color: theme.muted}]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '45%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  value: {
    marginTop: 8,
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    marginTop: 4,
    fontSize: 11,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
