#import <React/RCTBridgeModule.h>

#ifdef RCT_NEW_ARCH_ENABLED
#import <RNPerfMonitorSpec/RNPerfMonitorSpec.h>
#endif

@interface RNPerfMonitor : NSObject <RCTBridgeModule
#ifdef RCT_NEW_ARCH_ENABLED
, NativePerfMonitorSpec
#endif
>
@end
