#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface RentalHubAudioRoute : RCTEventEmitter <RCTBridgeModule>

+ (BOOL)sharedScreenOrientationEnabled;

@end
