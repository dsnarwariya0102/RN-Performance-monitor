import React, {
  forwardRef,
  Profiler,
  useCallback,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import {StyleSheet, View} from 'react-native';
import {usePerfEngine} from './hooks/usePerfEngine';
import {FloatingBubble} from './ui/FloatingBubble';
import {PerfDashboard} from './ui/PerfDashboard';
import {
  DEFAULT_THEME,
  severityForFps,
  severityForMemory,
  type PerfMonitorApi,
  type PerfMonitorProps,
} from './types';

export const PerfMonitor = forwardRef<PerfMonitorApi, PerfMonitorProps>(
  function PerfMonitor(props, ref) {
    const {
      enabled = true,
      currentScreenName,
      getCurrentScreenName,
      showFloatingButton = true,
      initiallyOpen = false,
      sampleIntervalMs = 1000,
      jankThresholdMs = 17,
      slowRenderThresholdMs = 16,
      historySize = 60,
      theme: themeProp,
      children,
      onSlowRender,
      onJank,
    } = props;

    const theme = useMemo(() => ({...DEFAULT_THEME, ...themeProp}), [themeProp]);
    const [open, setOpen] = useState(initiallyOpen);
    const openDashboard = useCallback(() => setOpen(true), []);

    const engine = usePerfEngine({
      enabled: !!enabled,
      getCurrentScreenName: () =>
        currentScreenName || getCurrentScreenName?.() || 'Unknown',
      sampleIntervalMs,
      jankThresholdMs,
      slowRenderThresholdMs,
      historySize,
      onSlowRender,
      onJank,
    });

    useImperativeHandle(
      ref,
      () => ({
        open: () => setOpen(true),
        close: () => setOpen(false),
        toggle: () => setOpen(value => !value),
        reset: engine.reset,
        getReport: () => engine.report,
      }),
      [engine.report, engine.reset],
    );

    if (!enabled) {
      return <>{children}</>;
    }

    const jsFps = engine.jsFps;
    const uiFps = engine.frames?.uiFps || 0;
    const memoryMb = engine.memory?.appUsedMb || 0;
    const fpsSeverity = severityForFps(uiFps || jsFps);
    const memSeverity = severityForMemory(
      memoryMb,
      engine.memory?.deviceTotalMb || 0,
    );
    const severity =
      engine.issue.severity === 'bad' ||
      fpsSeverity === 'bad' ||
      memSeverity === 'bad'
        ? 'bad'
        : engine.issue.severity === 'warn' ||
            fpsSeverity === 'warn' ||
            memSeverity === 'warn'
          ? 'warn'
          : 'good';

    const content = children ? (
      <Profiler id="App" onRender={engine.onRender}>
        {children}
      </Profiler>
    ) : null;

    return (
      <View style={styles.root}>
        <View style={styles.content}>{content}</View>
        <View pointerEvents="box-none" style={styles.overlay}>
          {showFloatingButton ? (
            <FloatingBubble
              jsFps={jsFps}
              uiFps={uiFps}
              memoryMb={memoryMb}
              jankCount={engine.jankEvents.length}
              severity={severity}
              issue={engine.issue}
              theme={theme}
              onPress={openDashboard}
            />
          ) : null}
        </View>
        <PerfDashboard
          visible={open}
          theme={theme}
          memory={engine.memory}
          frames={engine.frames}
          jsFps={jsFps}
          issue={engine.issue}
          memoryHistory={engine.memoryHistory}
          jsFpsHistory={engine.jsFpsHistory}
          uiFpsHistory={engine.uiFpsHistory}
          slowRenders={engine.slowRenders}
          jankEvents={engine.jankEvents}
          interactions={engine.interactions}
          report={engine.report}
          onClose={() => setOpen(false)}
          onReset={engine.reset}
          onMarkInteraction={engine.markInteraction}
          onEndInteraction={name => {
            engine.endInteraction(name);
          }}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
});
