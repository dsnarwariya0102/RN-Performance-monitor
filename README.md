# rn-performance-monitor

Chucker-style **in-app performance monitor** for React Native.

Enable it in debug, get a floating bubble, tap it, and inspect:

- **JS FPS** and **UI FPS**
- **Memory** (app / native / graphics where available)
- **Jank spikes** and dropped frames
- **Slow React renders** (Profiler)
- **Interaction timing**
- **Export JSON report**

## Install

```bash
yarn add rn-performance-monitor
# or
npm i rn-performance-monitor

cd ios && pod install
```

## Enable like Chucker

```tsx
import {PerfMonitor} from 'rn-performance-monitor';

export default function App() {
  return (
    <PerfMonitor enabled={__DEV__} showFloatingButton>
      {/* your app tree */}
      <RootNavigator />
    </PerfMonitor>
  );
}
```

That’s it. In debug mode you’ll see a floating **PERF** bubble with live FPS + memory. Tap it for the dashboard.

## Cause-aware colors (v1.1)

The floating bubble explains **why** things feel slow:

| Badge | Color | Meaning |
|---|---|---|
| **OK** | Green | Healthy |
| **RENDER** | Purple | Heavy React render |
| **UI BLOCK** / **JS BLOCK** | Red | Thread stutter — if renders happened too, likely blocked by rendering |
| **NETWORK** | Orange | Slow API (`fetch`) response / pending too long |
| **MEMORY** | Amber | High memory pressure |

Auto-tracks `fetch` while enabled (`trackNetwork`, default `true`).  
Tune with `slowNetworkThresholdMs` (default 1000).

## What developers get

### Floating bubble
Live summary:

`JS 58 · UI 60`  
`180 MB · jank 2`

Color changes with health:
- green = healthy
- amber = warning
- red = jank / pressure

### Dashboard tabs
1. **Overview** — metric cards + sparklines  
2. **Memory** — app / JS / native / graphics breakdown  
3. **Renders** — slow React commits  
4. **Jank** — UI/JS frame spikes  
5. **Actions** — measure interactions, reset, export JSON  

## Advanced

```tsx
const ref = useRef<PerfMonitorApi>(null);

<PerfMonitor
  ref={ref}
  enabled={__DEV__}
  sampleIntervalMs={800}
  jankThresholdMs={17}
  slowRenderThresholdMs={12}
  onSlowRender={item => console.log('slow', item)}
  onJank={event => console.log('jank', event)}
>
  <App />
</PerfMonitor>
```

```ts
ref.current?.open();
ref.current?.reset();
const report = ref.current?.getReport();
```

## How metrics are collected

| Metric | Source |
|---|---|
| JS FPS | `requestAnimationFrame` loop |
| UI FPS / jank | Android `Choreographer`, iOS `CADisplayLink` |
| Memory | Android `Debug.MemoryInfo` + ActivityManager, iOS `task_info` footprint |
| Slow renders | React `Profiler` around your tree |
| Interactions | Native timestamps via TurboModule |

## Debug-only recommendation

Always gate with `__DEV__` so release users never see it:

```tsx
{__DEV__ ? <PerfMonitor enabled>{children}</PerfMonitor> : children}
```

## Notes

- Best experience in debug / profile builds
- Native memory is more reliable than JS-only estimates
- This complements Android Studio / Xcode Instruments; it does not replace them
- Built for day-to-day developer UX, like Chucker for network

## Example

See `example/App.tsx` for a demo with intentional jank and the floating UI.
