import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export type NativeMemorySample = {
  usedJsHeapMb: number;
  totalJsHeapMb: number;
  usedNativeMb: number;
  totalNativeMb: number;
  usedGraphicsMb: number;
  appUsedMb: number;
  deviceTotalMb: number;
};

export type NativeFrameSample = {
  uiFps: number;
  jsFps: number;
  droppedFrames: number;
  jankCount: number;
  maxFrameMs: number;
  avgFrameMs: number;
};

export interface Spec extends TurboModule {
  start(sampleIntervalMs: number): void;
  stop(): void;
  getMemory(): Promise<NativeMemorySample>;
  getFrames(): Promise<NativeFrameSample>;
  resetCounters(): void;
  markInteraction(name: string): void;
  endInteraction(name: string): Promise<number>;
}

export default TurboModuleRegistry.get<Spec>('RNPerfMonitor');
