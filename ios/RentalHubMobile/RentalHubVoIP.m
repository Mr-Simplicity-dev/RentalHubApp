#import "RentalHubVoIP.h"
#import <PushKit/PushKit.h>
#import <CallKit/CallKit.h>
#import <AVFoundation/AVFoundation.h>
#import <UIKit/UIKit.h>

@interface RentalHubVoIP () <PKPushRegistryDelegate, CXProviderDelegate>
@property (nonatomic, strong) PKPushRegistry *registry;
@property (nonatomic, strong) CXProvider *provider;
@property (nonatomic, strong) NSMutableDictionary<NSUUID *, NSDictionary *> *calls;
@property (nonatomic, strong) NSMutableSet<NSUUID *> *answered;
@end

@implementation RentalHubVoIP
RCT_EXPORT_MODULE();
+ (BOOL)requiresMainQueueSetup { return YES; }
- (NSArray<NSString *> *)supportedEvents { return @[@"RentalHubVoIPToken", @"RentalHubCallAnswered", @"RentalHubCallEnded"]; }
static RentalHubVoIP *sharedInstance;
+ (void)start {
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    sharedInstance = [RentalHubVoIP new];
    sharedInstance.calls = [NSMutableDictionary dictionary];
    sharedInstance.answered = [NSMutableSet set];
    CXProviderConfiguration *config = [[CXProviderConfiguration alloc] initWithLocalizedName:@"Amana RentalHub NG"];
    config.supportsVideo = YES;
    config.maximumCallsPerCallGroup = 1;
    config.supportedHandleTypes = [NSSet setWithObject:@(CXHandleTypeGeneric)];
    sharedInstance.provider = [[CXProvider alloc] initWithConfiguration:config];
    [sharedInstance.provider setDelegate:sharedInstance queue:nil];
    sharedInstance.registry = [[PKPushRegistry alloc] initWithQueue:dispatch_get_main_queue()];
    sharedInstance.registry.delegate = sharedInstance;
    sharedInstance.registry.desiredPushTypes = [NSSet setWithObject:PKPushTypeVoIP];
  });
}
+ (NSString *)voipToken { return [[NSUserDefaults standardUserDefaults] stringForKey:@"rentalhub_voip_token"]; }
+ (BOOL)isOwnCallUUID:(NSUUID *)uuid {
  return uuid != nil && sharedInstance.calls[uuid] != nil;
}
// JS reports a call finished elsewhere (answered on another device,
// rejected, missed, ended) so CallKit stops ringing on this phone.
+ (void)reportEndedForCallId:(NSString *)callId reason:(NSString *)reason {
  if (!sharedInstance || callId.length == 0) return;
  dispatch_async(dispatch_get_main_queue(), ^{
    for (NSUUID *uuid in [sharedInstance.calls allKeys]) {
      NSDictionary *data = sharedInstance.calls[uuid];
      if ([[NSString stringWithFormat:@"%@", data[@"callId"] ?: @""] isEqualToString:callId]) {
        CXCallEndedReason endedReason = [reason isEqualToString:@"unanswered"]
          ? CXCallEndedReasonUnanswered : CXCallEndedReasonRemoteEnded;
        [sharedInstance.provider reportCallWithUUID:uuid endedAtDate:[NSDate date] reason:endedReason];
        [sharedInstance.calls removeObjectForKey:uuid];
        [sharedInstance.answered removeObject:uuid];
      }
    }
  });
}
RCT_EXPORT_METHOD(reportEnded:(NSString *)callId reason:(NSString *)reason) {
  [RentalHubVoIP reportEndedForCallId:callId reason:reason ?: @""];
}
RCT_EXPORT_METHOD(getVoIPToken:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  resolve([RentalHubVoIP voipToken] ?: [NSNull null]);
}
- (void)pushRegistry:(PKPushRegistry *)registry didUpdatePushCredentials:(PKPushCredentials *)credentials forType:(PKPushType)type {
  NSMutableString *hex = [NSMutableString string];
  const unsigned char *bytes = credentials.token.bytes;
  for (NSUInteger i = 0; i < credentials.token.length; i++) [hex appendFormat:@"%02x", bytes[i]];
  [[NSUserDefaults standardUserDefaults] setObject:hex forKey:@"rentalhub_voip_token"];
  if (self.bridge) [self sendEventWithName:@"RentalHubVoIPToken" body:@{@"token": hex}];
}
- (void)pushRegistry:(PKPushRegistry *)registry didInvalidatePushTokenForType:(PKPushType)type {
  [[NSUserDefaults standardUserDefaults] removeObjectForKey:@"rentalhub_voip_token"];
}
- (void)pushRegistry:(PKPushRegistry *)registry didReceiveIncomingPushWithPayload:(PKPushPayload *)payload forType:(PKPushType)type withCompletionHandler:(void (^)(void))completion {
  NSDictionary *data = payload.dictionaryPayload;
  NSString *callId = [NSString stringWithFormat:@"%@", data[@"callId"] ?: @""];
  NSString *caller = data[@"callerName"] ?: @"Amana RentalHub caller";
  BOOL video = [data[@"callType"] isEqualToString:@"video"];
  NSUUID *uuid = [NSUUID UUID];
  self.calls[uuid] = data;
  CXCallUpdate *update = [CXCallUpdate new];
  update.remoteHandle = [[CXHandle alloc] initWithType:CXHandleTypeGeneric value:callId];
  update.localizedCallerName = caller;
  update.hasVideo = video;
  update.supportsHolding = NO; update.supportsGrouping = NO; update.supportsUngrouping = NO; update.supportsDTMF = NO;
  // Apple requires reporting every VoIP push to CallKit immediately.
  [self.provider reportNewIncomingCallWithUUID:uuid update:update completion:^(NSError *error) { completion(); }];
  // Expire the CallKit call with the ringing window so a missed/cancelled
  // call does not ring forever if no ended event arrives.
  NSTimeInterval delay = 45;
  NSString *expiresAt = data[@"expiresAt"];
  if ([expiresAt isKindOfClass:[NSString class]] && expiresAt.length > 0) {
    NSISO8601DateFormatter *formatter = [NSISO8601DateFormatter new];
    formatter.formatOptions = NSISO8601DateFormatWithInternetDateTime | NSISO8601DateFormatWithFractionalSeconds;
    NSDate *expiry = [formatter dateFromString:expiresAt];
    if (!expiry) {
      formatter.formatOptions = NSISO8601DateFormatWithInternetDateTime;
      expiry = [formatter dateFromString:expiresAt];
    }
    if (expiry) delay = MAX(1, MIN(90, [expiry timeIntervalSinceNow]));
  }
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)),
                 dispatch_get_main_queue(), ^{
    if (self.calls[uuid] && ![self.answered containsObject:uuid]) {
      [self.provider reportCallWithUUID:uuid endedAtDate:[NSDate date] reason:CXCallEndedReasonUnanswered];
      [self.calls removeObjectForKey:uuid];
    }
  });
}
- (void)provider:(CXProvider *)provider performAnswerCallAction:(CXAnswerCallAction *)action {
  [self.answered addObject:action.callUUID];
  NSDictionary *data = self.calls[action.callUUID] ?: @{};
  [[NSNotificationCenter defaultCenter] postNotificationName:@"RentalHubCallAnswered" object:nil userInfo:data];
  if (self.bridge) [self sendEventWithName:@"RentalHubCallAnswered" body:data];
  [action fulfill];
}
- (void)provider:(CXProvider *)provider performEndCallAction:(CXEndCallAction *)action {
  NSDictionary *data = self.calls[action.callUUID] ?: @{};
  [[NSNotificationCenter defaultCenter] postNotificationName:@"RentalHubCallEnded" object:nil userInfo:data];
  if (self.bridge) [self sendEventWithName:@"RentalHubCallEnded" body:data];
  [self.calls removeObjectForKey:action.callUUID];
  [self.answered removeObject:action.callUUID];
  [action fulfill];
}
- (void)provider:(CXProvider *)provider didActivateAudioSession:(AVAudioSession *)audioSession {
  NSError *error = nil;
  [audioSession setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeVoiceChat options:AVAudioSessionCategoryOptionAllowBluetooth | AVAudioSessionCategoryOptionAllowBluetoothA2DP error:&error];
  [audioSession setActive:YES error:&error];
}
- (void)provider:(CXProvider *)provider didDeactivateAudioSession:(AVAudioSession *)audioSession {
  [UIDevice currentDevice].proximityMonitoringEnabled = NO;
  [UIApplication sharedApplication].idleTimerDisabled = NO;
  [audioSession setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
}
- (void)providerDidReset:(CXProvider *)provider { [self.calls removeAllObjects]; [self.answered removeAllObjects]; }
@end
