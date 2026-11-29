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

Requires React Native `>=0.73` and React `>=18.2`. The npm package ships compiled JS (`lib/`) plus native Android/iOS sources.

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

That’s it. In debug mode you’ll see a floating bubble with live FPS + a clear reason label. Tap it for the dashboard.

## Why is my screen laggy?

The monitor’s main job is to answer this while you use the app:

| Badge | Meaning |
|---|---|
| **SMOOTH** | Screen feels fine right now |
| **HEAVY RENDER** | React rendering/commit is expensive |
| **JS BUSY** | JS thread busy (listeners, timers, state, logic) |
| **UI BLOCK** | Native/UI thread blocked (layout, images, animations) |
| **MEMORY** | Memory pressure may be causing lag |

So a developer can immediately understand:
- laggy because of **rendering**?
- laggy because **JS is busy**?
- laggy because **UI/main thread** is blocked?

### Dashboard tabs
1. **Overview** — metric cards + sparklines  
2. **Why** — plain-English cause + what to check next  
3. **Memory** — app / JS / native / graphics breakdown  
4. **Renders** — slow React commits  
5. **Jank** — UI/JS frame spikes  
6. **Actions** — measure interactions, reset, export JSON  

## Advanced

```tsx
const ref = useRef<PerfMonitorApi>(null);

<PerfMonitor
  ref={ref}
  enabled={__DEV__}
  currentScreenName="HomeScreen"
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

With React Navigation, pass the active route so exported reports and jank/render events tell
you which screen the user was on:

```tsx
<PerfMonitor
  enabled={__DEV__}
  getCurrentScreenName={() => navigationRef.getCurrentRoute()?.name}
>
  <RootNavigator />
</PerfMonitor>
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
