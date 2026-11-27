#import "RNPerfMonitor.h"
#import <QuartzCore/QuartzCore.h>
#import <mach/mach.h>

@implementation RNPerfMonitor {
  CADisplayLink *_link;
  BOOL _running;
  double _uiFps;
  double _maxFrameMs;
  double _avgFrameMs;
  NSInteger _droppedFrames;
  NSInteger _jankCount;
  CFTimeInterval _windowStart;
  NSInteger _windowFrames;
  CFTimeInterval _lastTimestamp;
  double _sumFrameMs;
  NSInteger _countedFrames;
  NSMutableDictionary<NSString *, NSNumber *> *_interactions;
}

RCT_EXPORT_MODULE(RNPerfMonitor)

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (instancetype)init {
  if (self = [super init]) {
    _interactions = [NSMutableDictionary dictionary];
  }
  return self;
}

RCT_EXPORT_METHOD(start:(double)sampleIntervalMs) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self->_running) {
      return;
    }
    self->_running = YES;
    [self resetWindow];
    self->_link = [CADisplayLink displayLinkWithTarget:self selector:@selector(onFrame:)];
    [self->_link addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
  });
}

RCT_EXPORT_METHOD(stop) {
  dispatch_async(dispatch_get_main_queue(), ^{
    self->_running = NO;
    [self->_link invalidate];
    self->_link = nil;
  });
}

RCT_EXPORT_METHOD(resetCounters) {
  self->_droppedFrames = 0;
  self->_jankCount = 0;
  self->_maxFrameMs = 0;
  self->_avgFrameMs = 0;
  self->_uiFps = 0;
  [self->_interactions removeAllObjects];
  [self resetWindow];
}

RCT_EXPORT_METHOD(getMemory:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  task_vm_info_data_t info;
  mach_msg_type_number_t count = TASK_VM_INFO_COUNT;
  kern_return_t kr = task_info(mach_task_self(), TASK_VM_INFO, (task_info_t)&info, &count);
  double usedNativeMb = 0;
  if (kr == KERN_SUCCESS) {
    usedNativeMb = info.phys_footprint / (1024.0 * 1024.0);
  }

  double deviceTotalMb = [NSProcessInfo processInfo].physicalMemory / (1024.0 * 1024.0);
  resolve(@{
    @"usedJsHeapMb": @(0),
    @"totalJsHeapMb": @(0),
    @"usedNativeMb": @(usedNativeMb),
    @"totalNativeMb": @(usedNativeMb),
    @"usedGraphicsMb": @(0),
    @"appUsedMb": @(usedNativeMb),
    @"deviceTotalMb": @(deviceTotalMb),
  });
}

RCT_EXPORT_METHOD(getFrames:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  resolve(@{
    @"uiFps": @(self->_uiFps),
    @"jsFps": @(0),
    @"droppedFrames": @(self->_droppedFrames),
    @"jankCount": @(self->_jankCount),
    @"maxFrameMs": @(self->_maxFrameMs),
    @"avgFrameMs": @(self->_avgFrameMs),
  });
}

RCT_EXPORT_METHOD(markInteraction:(NSString *)name) {
  if (name.length == 0) return;
  self->_interactions[name] = @(CACurrentMediaTime() * 1000.0);
}

RCT_EXPORT_METHOD(endInteraction:(NSString *)name
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject) {
  NSNumber *started = self->_interactions[name ?: @""];
  [self->_interactions removeObjectForKey:name ?: @""];
  if (!started) {
    resolve(@(0));
    return;
  }
  double duration = (CACurrentMediaTime() * 1000.0) - started.doubleValue;
  resolve(@(MAX(0, duration)));
}

- (void)onFrame:(CADisplayLink *)link {
  if (!_running) return;
  CFTimeInterval now = link.timestamp;
  if (_lastTimestamp > 0) {
    double frameMs = (now - _lastTimestamp) * 1000.0;
    _sumFrameMs += frameMs;
    _countedFrames += 1;
    if (frameMs > _maxFrameMs) _maxFrameMs = frameMs;
    if (frameMs > 17.0) {
      _jankCount += 1;
      NSInteger dropped = MAX(0, (NSInteger)(frameMs / 16.666) - 1);
      _droppedFrames += dropped;
    }
  }
  _lastTimestamp = now;
  if (_windowStart <= 0) _windowStart = now;
  _windowFrames += 1;
  double elapsed = (now - _windowStart) * 1000.0;
  if (elapsed >= 500.0) {
    _uiFps = (_windowFrames * 1000.0) / elapsed;
    _avgFrameMs = _countedFrames > 0 ? (_sumFrameMs / _countedFrames) : 0;
    _windowFrames = 0;
    _windowStart = now;
    _sumFrameMs = 0;
    _countedFrames = 0;
  }
}

- (void)resetWindow {
  _windowStart = 0;
  _windowFrames = 0;
  _lastTimestamp = 0;
  _sumFrameMs = 0;
  _countedFrames = 0;
}

#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativePerfMonitorSpecJSI>(params);
}
#endif

@end
