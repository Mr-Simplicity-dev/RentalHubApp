#import <React/RCTEventEmitter.h>
@interface RentalHubVoIP : RCTEventEmitter
+ (void)start;
+ (NSString *)voipToken;
@end
