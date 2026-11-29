import React, {useMemo, useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {
  FrameSnapshot,
  InteractionRecord,
  JankEvent,
  MemorySnapshot,
  PerfIssue,
  PerfReport,
  PerfTheme,
  RenderRecord,
} from '../types';
import {
  colorForIssue,
  formatFps,
  formatMb,
  formatMs,
  severityForFps,
  severityForFrameMs,
  severityForMemory,
} from '../types';
import {MetricCard} from './MetricCard';
import {Sparkline} from './Sparkline';

type Tab = 'overview' | 'why' | 'memory' | 'renders' | 'jank' | 'actions';

type Props = {
  visible: boolean;
  theme: PerfTheme;
  memory: MemorySnapshot | null;
  frames: FrameSnapshot | null;
  jsFps: number;
  issue: PerfIssue;
  memoryHistory: number[];
  jsFpsHistory: number[];
  uiFpsHistory: number[];
  slowRenders: RenderRecord[];
  jankEvents: JankEvent[];
  interactions: InteractionRecord[];
  report: PerfReport;
  onClose: () => void;
  onReset: () => void;
  onMarkInteraction: (name: string) => void;
  onEndInteraction: (name: string) => void;
};

const TABS: Tab[] = ['overview', 'why', 'memory', 'renders', 'jank', 'actions'];

export function PerfDashboard({
  visible,
  theme,
  memory,
  frames,
  jsFps,
  issue,
  memoryHistory,
  jsFpsHistory,
  uiFpsHistory,
  slowRenders,
  jankEvents,
  interactions,
  report,
  onClose,
  onReset,
  onMarkInteraction,
  onEndInteraction,
}: Props) {
  const [tab, setTab] = useState<Tab>('overview');

  // Keep previous FPS/memory severity, and combine with cause diagnosis.
  const metricHealth = useMemo(() => {
    const fps = severityForFps(frames?.uiFps || jsFps);
    const mem = severityForMemory(
      memory?.appUsedMb || 0,
      memory?.deviceTotalMb || 0,
    );
    if (fps === 'bad' || mem === 'bad' || issue.severity === 'bad') return 'bad';
    if (fps === 'warn' || mem === 'warn' || issue.severity === 'warn') return 'warn';
    return 'good';
  }, [
    frames?.uiFps,
    issue.severity,
    jsFps,
    memory?.appUsedMb,
    memory?.deviceTotalMb,
  ]);

  const healthColor =
    issue.cause === 'ok'
      ? metricHealth === 'good'
        ? theme.good
        : metricHealth === 'warn'
          ? theme.warn
          : theme.bad
      : colorForIssue(issue, theme);

  const causeGuide = useMemo(
    () => [
      {
        badge: 'HEAVY RENDER',
        meaning: 'React component tree is expensive to commit.',
      },
      {
        badge: 'JS BUSY',
        meaning: 'JS thread busy — listeners, timers, state, or logic work.',
      },
      {
        badge: 'UI BLOCK',
        meaning: 'Native/UI thread blocked — layout, images, animations.',
      },
      {
        badge: 'MEMORY',
        meaning: 'Memory pressure may be making the screen feel laggy.',
      },
      {
        badge: 'SMOOTH',
        meaning: 'No major lag detected on this screen right now.',
      },
    ],
    [],
  );

  const exportReport = async () => {
    const payload = JSON.stringify(report, null, 2);
    try {
      await Share.share({
        title: 'RN Perf Monitor Report',
        message: payload,
      });
    } catch {
      // ignore cancel
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View style={[styles.screen, {backgroundColor: theme.background}]}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, {color: theme.text}]}>Perf Monitor</Text>
            <Text style={[styles.subtitle, {color: theme.muted}]}>
              Live debug metrics · Chucker-style
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={[styles.close, {borderColor: theme.border}]}>
            <Text style={{color: theme.text, fontWeight: '700'}}>Close</Text>
          </Pressable>
        </View>

        <View style={[styles.health, {backgroundColor: theme.card, borderColor: theme.border}]}>
          <View style={[styles.healthDot, {backgroundColor: healthColor}]} />
          <Text style={[styles.healthText, {color: healthColor}]}>
            {issue.badge}
          </Text>
          <Text style={[styles.healthTitle, {color: theme.text}]}>
            {issue.title}
          </Text>
          <Text style={[styles.healthMeta, {color: theme.muted}]}>
            {issue.hint}
          </Text>
          <Text style={[styles.healthMeta, {color: theme.text, marginTop: 8}]}>
            Screen: {report.currentScreen}
          </Text>
          <Text style={[styles.healthMeta, {color: theme.muted}]}>
            JS {formatFps(jsFps)}fps · UI {formatFps(frames?.uiFps || 0)}fps ·{' '}
            {formatMb(memory?.appUsedMb || 0)}
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}>
          {TABS.map(item => {
            const active = item === tab;
            return (
              <Pressable
                key={item}
                onPress={() => setTab(item)}
                style={[
                  styles.tab,
                  {
                    backgroundColor: active ? theme.accent : theme.card,
                    borderColor: theme.border,
                  },
                ]}>
                <Text
                  style={{
                    color: active ? '#08111F' : theme.text,
                    fontWeight: '700',
                    textTransform: 'capitalize',
                  }}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView contentContainerStyle={styles.content}>
          {tab === 'overview' ? (
            <>
              <View style={styles.grid}>
                <MetricCard
                  label="JS FPS"
                  value={formatFps(jsFps)}
                  hint="JS thread loop"
                  severity={severityForFps(jsFps)}
                  theme={theme}
                />
                <MetricCard
                  label="UI FPS"
                  value={formatFps(frames?.uiFps || 0)}
                  hint="Native UI thread"
                  severity={severityForFps(frames?.uiFps || 0)}
                  theme={theme}
                />
                <MetricCard
                  label="Memory"
                  value={formatMb(memory?.appUsedMb || 0)}
                  hint="App process"
                  severity={severityForMemory(
                    memory?.appUsedMb || 0,
                    memory?.deviceTotalMb || 0,
                  )}
                  theme={theme}
                />
                <MetricCard
                  label="Jank"
                  value={`${jankEvents.length}`}
                  hint={`max ${formatMs(frames?.maxFrameMs || 0)}`}
                  severity={severityForFrameMs(frames?.maxFrameMs || 0)}
                  theme={theme}
                />
              </View>

              <Panel title="JS FPS history" theme={theme}>
                <Sparkline values={jsFpsHistory} color={theme.accent} max={60} />
              </Panel>
              <Panel title="UI FPS history" theme={theme}>
                <Sparkline values={uiFpsHistory} color={theme.good} max={60} />
              </Panel>
              <Panel title="Memory history" theme={theme}>
                <Sparkline values={memoryHistory} color={theme.warn} />
              </Panel>
            </>
          ) : null}

          {tab === 'why' ? (
            <>
              <Panel title="Why is this screen laggy?" theme={theme}>
                <Text style={[styles.whyBadge, {color: healthColor}]}>
                  {issue.badge}
                </Text>
                <Text style={[styles.whyTitle, {color: theme.text}]}>
                  {issue.title}
                </Text>
                <Text style={[styles.help, {color: theme.muted}]}>
                  {issue.hint}
                </Text>
              </Panel>

              <Panel title="How to read the badges" theme={theme}>
                {causeGuide.map(item => (
                  <View key={item.badge} style={styles.guideRow}>
                    <Text style={[styles.guideBadge, {color: theme.text}]}>
                      {item.badge}
                    </Text>
                    <Text style={[styles.help, {color: theme.muted, flex: 1}]}>
                      {item.meaning}
                    </Text>
                  </View>
                ))}
              </Panel>

              <Text style={[styles.help, {color: theme.muted}]}>
                Tip: pass `getCurrentScreenName` so every issue is linked to the
                active screen name.
              </Text>
            </>
          ) : null}

          {tab === 'memory' ? (
            <>
              <Panel title="Breakdown" theme={theme}>
                <Row label="App used" value={formatMb(memory?.appUsedMb || 0)} theme={theme} />
                <Row label="JS heap" value={formatMb(memory?.usedJsHeapMb || 0)} theme={theme} />
                <Row label="Native" value={formatMb(memory?.usedNativeMb || 0)} theme={theme} />
                <Row
                  label="Graphics"
                  value={formatMb(memory?.usedGraphicsMb || 0)}
                  theme={theme}
                />
                <Row
                  label="Device total"
                  value={formatMb(memory?.deviceTotalMb || 0)}
                  theme={theme}
                />
              </Panel>
              <Panel title="Trend" theme={theme}>
                <Sparkline values={memoryHistory} color={theme.warn} height={72} />
              </Panel>
              <Text style={[styles.help, {color: theme.muted}]}>
                Rising native memory without dropping after screen changes often means a leak
                or retained images/views.
              </Text>
            </>
          ) : null}

          {tab === 'renders' ? (
            <>
              <Text style={[styles.help, {color: theme.muted}]}>
                Slow React commits over your threshold. Wrap screens with the included Profiler
                tree to capture component ids.
              </Text>
              {slowRenders.length === 0 ? (
                <Empty text="No slow renders yet. Interact with the app." theme={theme} />
              ) : (
                slowRenders.map(item => (
                  <View
                    key={`${item.id}-${item.timestamp}`}
                    style={[styles.listCard, {backgroundColor: theme.card, borderColor: theme.border}]}>
                    <Text style={[styles.listTitle, {color: theme.text}]}>{item.id}</Text>
                    <Text style={{color: theme.muted}}>
                      {item.screen} · {item.phase} · {formatMs(item.actualDuration)} (base{' '}
                      {formatMs(item.baseDuration)})
                    </Text>
                  </View>
                ))
              )}
            </>
          ) : null}

          {tab === 'jank' ? (
            <>
              <Panel title="Frame stats" theme={theme}>
                <Row label="Dropped frames" value={`${frames?.droppedFrames || 0}`} theme={theme} />
                <Row label="Jank count" value={`${frames?.jankCount || 0}`} theme={theme} />
                <Row label="Avg frame" value={formatMs(frames?.avgFrameMs || 0)} theme={theme} />
                <Row label="Max frame" value={formatMs(frames?.maxFrameMs || 0)} theme={theme} />
              </Panel>
              {jankEvents.length === 0 ? (
                <Empty text="No jank spikes yet." theme={theme} />
              ) : (
                jankEvents.map(event => (
                  <View
                    key={event.id}
                    style={[styles.listCard, {backgroundColor: theme.card, borderColor: theme.border}]}>
                    <Text style={[styles.listTitle, {color: theme.text}]}>
                      {event.screen} · {event.source.toUpperCase()} · {formatMs(event.durationMs)}
                    </Text>
                    <Text style={{color: theme.muted}}>{event.note}</Text>
                  </View>
                ))
              )}
            </>
          ) : null}

          {tab === 'actions' ? (
            <>
              <Panel title="Measure an interaction" theme={theme}>
                <Text style={[styles.help, {color: theme.muted, marginBottom: 10}]}>
                  Tap Start before a user action, then End after the UI settles.
                </Text>
                <View style={styles.rowBtns}>
                  <ActionButton
                    label="Start tap"
                    theme={theme}
                    onPress={() => onMarkInteraction('tap')}
                  />
                  <ActionButton
                    label="End tap"
                    theme={theme}
                    onPress={() => onEndInteraction('tap')}
                  />
                </View>
              </Panel>

              {interactions.map(item => (
                <View
                  key={item.id}
                  style={[styles.listCard, {backgroundColor: theme.card, borderColor: theme.border}]}>
                  <Text style={[styles.listTitle, {color: theme.text}]}>{item.name}</Text>
                  <Text style={{color: theme.muted}}>
                    {item.screen} · {formatMs(item.durationMs)}
                  </Text>
                </View>
              ))}

              <View style={styles.rowBtns}>
                <ActionButton label="Reset data" theme={theme} onPress={onReset} />
                <ActionButton label="Export JSON" theme={theme} onPress={exportReport} />
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Panel({
  title,
  theme,
  children,
}: {
  title: string;
  theme: PerfTheme;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.panel, {backgroundColor: theme.card, borderColor: theme.border}]}>
      <Text style={[styles.panelTitle, {color: theme.text}]}>{title}</Text>
      {children}
    </View>
  );
}

function Row({
  label,
  value,
  theme,
}: {
  label: string;
  value: string;
  theme: PerfTheme;
}) {
  return (
    <View style={styles.kv}>
      <Text style={{color: theme.muted}}>{label}</Text>
      <Text style={{color: theme.text, fontWeight: '700'}}>{value}</Text>
    </View>
  );
}

function Empty({text, theme}: {text: string; theme: PerfTheme}) {
  return (
    <View style={[styles.empty, {borderColor: theme.border}]}>
      <Text style={{color: theme.muted}}>{text}</Text>
    </View>
  );
}

function ActionButton({
  label,
  theme,
  onPress,
}: {
  label: string;
  theme: PerfTheme;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.action, {backgroundColor: theme.accent}]}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, paddingTop: 12},
  header: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {fontSize: 22, fontWeight: '800'},
  subtitle: {marginTop: 2, fontSize: 12},
  close: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  health: {
    marginTop: 14,
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  healthDot: {width: 10, height: 10, borderRadius: 5, marginBottom: 8},
  healthText: {fontSize: 14, fontWeight: '800', letterSpacing: 0.4},
  healthTitle: {marginTop: 6, fontSize: 16, fontWeight: '800'},
  healthMeta: {marginTop: 4, fontSize: 12, lineHeight: 17},
  whyBadge: {fontSize: 13, fontWeight: '800', letterSpacing: 0.5},
  whyTitle: {marginTop: 6, fontSize: 16, fontWeight: '800'},
  guideRow: {gap: 4, marginBottom: 10},
  guideBadge: {fontSize: 12, fontWeight: '800'},
  tabs: {paddingHorizontal: 16, paddingTop: 14, gap: 8},
  tab: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  content: {padding: 16, paddingBottom: 40, gap: 12},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  panel: {borderWidth: 1, borderRadius: 16, padding: 12, gap: 8},
  panelTitle: {fontSize: 14, fontWeight: '800', marginBottom: 4},
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  help: {fontSize: 12, lineHeight: 18},
  listCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  listTitle: {fontWeight: '700', marginBottom: 4},
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
  },
  rowBtns: {flexDirection: 'row', gap: 10, marginTop: 8},
  action: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionText: {color: '#08111F', fontWeight: '800'},
});
