import React, {useRef} from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {PerfMonitor, type PerfMonitorApi} from '../src';

function HeavyList() {
  const items = Array.from({length: 40}, (_, index) => `Row ${index + 1}`);
  return (
    <View style={styles.card}>
      {items.map(item => (
        <Text key={item} style={styles.row}>
          {item} · simulated content block for render pressure
        </Text>
      ))}
    </View>
  );
}

export default function App() {
  const perfRef = useRef<PerfMonitorApi>(null);

  return (
    <PerfMonitor
      ref={perfRef}
      enabled={__DEV__}
      showFloatingButton
      sampleIntervalMs={800}
      jankThresholdMs={17}
      slowRenderThresholdMs={8}>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>RN Perf Monitor</Text>
          <Text style={styles.subtitle}>
            Floating bubble works like Chucker. Tap it to inspect FPS, memory,
            jank, and slow React renders.
          </Text>

          <View style={styles.actions}>
            <Button label="Open dashboard" onPress={() => perfRef.current?.open()} />
            <Button
              label="Cause JS jank"
              onPress={() => {
                const start = Date.now();
                while (Date.now() - start < 80) {
                  // intentional sync work to create a jank spike
                }
              }}
            />
            <Button
              label="Export report"
              onPress={() => {
                const report = perfRef.current?.getReport();
                console.log('PERF REPORT', report);
              }}
            />
          </View>

          <HeavyList />
        </ScrollView>
      </SafeAreaView>
    </PerfMonitor>
  );
}

function Button({label, onPress}: {label: string; onPress: () => void}) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#F4F7FB'},
  content: {padding: 16, gap: 12},
  title: {fontSize: 28, fontWeight: '800', color: '#0B1220'},
  subtitle: {fontSize: 14, lineHeight: 20, color: '#475569'},
  actions: {gap: 8},
  button: {
    backgroundColor: '#5B8CFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {color: '#08111F', fontWeight: '800'},
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  row: {color: '#0F172A', fontSize: 13},
});
