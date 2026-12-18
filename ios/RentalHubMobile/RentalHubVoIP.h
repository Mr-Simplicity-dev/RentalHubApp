#import <React/RCTEventEmitter.h>
@interface RentalHubVoIP : RCTEventEmitter
+ (void)start;
+ (NSString *)voipToken;
+ (BOOL)isOwnCallUUID:(NSUUID *)uuid;
+ (void)reportEndedForCallId:(NSString *)callId reason:(NSString *)reason;
@end
