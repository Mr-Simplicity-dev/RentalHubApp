#import "RentalHubAudioRoute.h"
#import "RentalHubVoIP.h"

#import <AVFoundation/AVAudioSession.h>
#import <UIKit/UIKit.h>
#import <CallKit/CallKit.h>
#import <React/RCTBridge.h>

@interface NSObject (RentalHubWebRTCGuard)
- (void)mediaStreamTrackSetEnabled:(NSNumber *)pcId :(NSString *)trackId :(BOOL)enabled;
@end

@interface RentalHubAudioRoute () <CXCallObserverDelegate>
@property(nonatomic, strong) CXCallObserver *phoneCallObserver;
@property(nonatomic, assign) BOOL watchingCalls;
@property(nonatomic, assign) BOOL audioInterrupted;
@property(nonatomic, copy) NSString *lastInterruption;
@property(nonatomic, copy) NSString *guardedAudio;
@property(nonatomic, copy) NSString *guardedCamera;
@property(nonatomic, copy) NSString *guardedScreen;
@property(nonatomic, assign) BOOL callActive;
@property(nonatomic, assign) BOOL videoScreenAwake;
- (void)updateProximity;
- (void)protectMedia:(NSString *)state;
@end

static BOOL sharedScreenOrientation = NO;

@implementation RentalHubAudioRoute

RCT_EXPORT_MODULE()

+ (BOOL)sharedScreenOrientationEnabled
{
  return sharedScreenOrientation;
}

RCT_EXPORT_METHOD(setSharedScreenOrientation:(BOOL)enabled
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    sharedScreenOrientation = enabled;
    if (@available(iOS 16.0, *)) {
      for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
        if (![scene isKindOfClass:UIWindowScene.class] || scene.activationState != UISceneActivationStateForegroundActive) continue;
        UIWindowScene *windowScene = (UIWindowScene *)scene;
        for (UIWindow *window in windowScene.windows) {
          UIViewController *controller = window.rootViewController;
          [controller setNeedsUpdateOfSupportedInterfaceOrientations];
          while (controller.presentedViewController) controller = controller.presentedViewController;
          [controller setNeedsUpdateOfSupportedInterfaceOrientations];
        }
        if (!enabled) {
          UIWindowSceneGeometryPreferencesIOS *preferences = [[UIWindowSceneGeometryPreferencesIOS alloc] initWithInterfaceOrientations:UIInterfaceOrientationMaskPortrait];
          [windowScene requestGeometryUpdateWithPreferences:preferences errorHandler:nil];
        }
      }
    } else {
      [UIViewController attemptRotationToDeviceOrientation];
    }
    resolve(@YES);
  });
}

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[@"RentalHubAudioRouteChanged", @"RentalHubCallInterruption"];
}

- (NSString *)interruptionState
{
  BOOL ringing = NO;
  CXCallObserver *observer = self.phoneCallObserver ?: [[CXCallObserver alloc] init];
  for (CXCall *call in observer.calls) {
    if (call.hasEnded) continue;
    // Our own CallKit call is not a phone-call interruption: counting it
    // made prepareVoiceAudio refuse and protectMedia mute our own tracks.
    if ([RentalHubVoIP isOwnCallUUID:call.UUID]) continue;
    if (call.hasConnected || call.isOutgoing) return @"held";
    ringing = YES;
  }
  if (self.audioInterrupted) return @"held";
  return ringing ? @"ringing" : @"idle";
}

- (void)emitInterruption
{
  if (!self.watchingCalls) return;
  NSString *state = [self interruptionState];
  if (![state isEqualToString:self.lastInterruption]) {
    self.lastInterruption = state;
    [self protectMedia:state];
    [self sendEventWithName:@"RentalHubCallInterruption" body:state];
  }
}

- (void)updateProximity
{
  // iOS equivalent of Android proximity screen-off: blank at the ear only
  // for earpiece audio calls; never on speaker/Bluetooth/video.
  BOOL earpiece = [[self routeState][@"route"] isEqualToString:@"earpiece"];
  // Video on screen (JS-decided) or a live camera/screen track: never
  // blank at the ear. Audio-only keeps earpiece proximity blanking.
  BOOL video = self.videoScreenAwake || self.guardedCamera.length > 0 || self.guardedScreen.length > 0;
  [UIDevice currentDevice].proximityMonitoringEnabled = self.callActive && earpiece && !video;
  // Keep awake for video only; audio may dim/off while the mic continues.
  [UIApplication sharedApplication].idleTimerDisabled = self.callActive && self.videoScreenAwake;
}
- (void)protectMedia:(NSString *)state
{
  if ([state isEqualToString:@"idle"]) return;
  id<RCTBridgeModule> rtc = [self.bridge moduleForName:@"WebRTCModule"];
  if (!rtc || ![(NSObject *)rtc respondsToSelector:@selector(mediaStreamTrackSetEnabled:::)]) return;
  dispatch_queue_t queue = [rtc methodQueue];
  if (!queue) return;
  NSString *screen = self.guardedScreen;
  NSString *audio = self.guardedAudio;
  NSString *camera = self.guardedCamera;
  dispatch_async(queue, ^{
    if (screen.length) [(NSObject *)rtc mediaStreamTrackSetEnabled:@(-1) :screen :NO];
    if ([state isEqualToString:@"held"]) {
      if (audio.length) [(NSObject *)rtc mediaStreamTrackSetEnabled:@(-1) :audio :NO];
      if (camera.length) [(NSObject *)rtc mediaStreamTrackSetEnabled:@(-1) :camera :NO];
    }
  });
}

RCT_EXPORT_METHOD(setVideoScreenAwake:(BOOL)enabled)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.videoScreenAwake = enabled;
    [self updateProximity];
  });
}

RCT_EXPORT_METHOD(setCallMediaTracks:(NSString *)audioId cameraId:(NSString *)cameraId screenId:(NSString *)screenId)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.guardedAudio = audioId;
    self.guardedCamera = cameraId;
    self.guardedScreen = screenId;
    [self updateProximity];
    if (self.watchingCalls) [self protectMedia:[self interruptionState]];
  });
}

- (void)callObserver:(CXCallObserver *)callObserver callChanged:(CXCall *)call
{
  [self emitInterruption];
}

- (void)handleAudioInterruption:(NSNotification *)notification
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.audioInterrupted = [notification.userInfo[AVAudioSessionInterruptionTypeKey] unsignedIntegerValue] == AVAudioSessionInterruptionTypeBegan;
    [self emitInterruption];
  });
}

RCT_EXPORT_METHOD(watchCallInterruptions:(BOOL)enabled resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.watchingCalls = enabled;
    if (enabled && !self.phoneCallObserver) {
      self.phoneCallObserver = [[CXCallObserver alloc] init];
      [self.phoneCallObserver setDelegate:self queue:dispatch_get_main_queue()];
      [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(handleAudioInterruption:) name:AVAudioSessionInterruptionNotification object:nil];
    } else if (!enabled) {
      [self.phoneCallObserver setDelegate:nil queue:nil];
      self.phoneCallObserver = nil;
      self.audioInterrupted = NO;
      [[NSNotificationCenter defaultCenter] removeObserver:self name:AVAudioSessionInterruptionNotification object:nil];
    }
    self.lastInterruption = [self interruptionState];
    if (enabled) [self protectMedia:self.lastInterruption];
    resolve(self.lastInterruption);
  });
}

- (void)startObserving
{
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(handleRouteChange:)
                                               name:AVAudioSessionRouteChangeNotification
                                             object:nil];
}

- (void)stopObserving
{
  [[NSNotificationCenter defaultCenter] removeObserver:self
                                                  name:AVAudioSessionRouteChangeNotification
                                                object:nil];
}

- (void)handleRouteChange:(NSNotification *)notification
{
  [self updateProximity];
  [self sendEventWithName:@"RentalHubAudioRouteChanged" body:[self routeState]];
}

- (BOOL)hasBluetoothOutput
{
  for (AVAudioSessionPortDescription *port in AVAudioSession.sharedInstance.currentRoute.outputs) {
    if ([port.portType isEqualToString:AVAudioSessionPortBluetoothA2DP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothHFP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothLE]) {
      return YES;
    }
  }
  return NO;
}

- (NSDictionary *)routeState
{
  AVAudioSession *session = AVAudioSession.sharedInstance;
  NSMutableArray *available = [NSMutableArray arrayWithArray:@[@"earpiece", @"speaker"]];
  if ([self hasBluetoothOutput]) [available addObject:@"bluetooth"];

  NSString *route = @"earpiece";
  for (AVAudioSessionPortDescription *port in session.currentRoute.outputs) {
    if ([port.portType isEqualToString:AVAudioSessionPortBuiltInSpeaker]) {
      route = @"speaker";
      break;
    }
    if ([port.portType isEqualToString:AVAudioSessionPortBluetoothA2DP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothHFP] ||
        [port.portType isEqualToString:AVAudioSessionPortBluetoothLE]) {
      route = @"bluetooth";
      break;
    }
    if ([port.portType isEqualToString:AVAudioSessionPortHeadphones] ||
        [port.portType isEqualToString:AVAudioSessionPortHeadsetMic] ||
        [port.portType isEqualToString:AVAudioSessionPortUSBAudio]) {
      route = @"wired";
      break;
    }
  }

  return @{
    @"route": route,
    @"available": available,
    @"supported": @YES,
  };
}

RCT_EXPORT_METHOD(getState:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve([self routeState]);
}

RCT_EXPORT_METHOD(setRoute:(NSString *)route resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (![[self interruptionState] isEqualToString:@"idle"]) {
      reject(@"PHONE_CALL_ACTIVE", @"The phone call is using the audio output.", nil);
      return;
    }
    AVAudioSession *session = AVAudioSession.sharedInstance;
    NSError *error = nil;
    AVAudioSessionCategoryOptions options = AVAudioSessionCategoryOptionAllowBluetooth |
      AVAudioSessionCategoryOptionAllowBluetoothA2DP;

    if ([route isEqualToString:@"speaker"]) {
      options |= AVAudioSessionCategoryOptionDefaultToSpeaker;
      [session setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeVoiceChat options:options error:&error];
      if (!error) [session overrideOutputAudioPort:AVAudioSessionPortOverrideSpeaker error:&error];
    } else if ([route isEqualToString:@"earpiece"]) {
      [session setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeVoiceChat options:options error:&error];
      if (!error) [session overrideOutputAudioPort:AVAudioSessionPortOverrideNone error:&error];
    } else if ([route isEqualToString:@"bluetooth"]) {
      if (![self hasBluetoothOutput]) {
        reject(@"NO_BLUETOOTH_DEVICE", @"Connect a Bluetooth audio device first.", nil);
        return;
      }
      [session setCategory:AVAudioSessionCategoryPlayAndRecord mode:AVAudioSessionModeVoiceChat options:options error:&error];
      if (!error) [session overrideOutputAudioPort:AVAudioSessionPortOverrideNone error:&error];
    } else {
      reject(@"UNKNOWN_ROUTE", @"Unsupported audio route.", nil);
      return;
    }

    if (error) {
      reject(@"AUDIO_ROUTE_FAILED", error.localizedDescription, error);
      return;
    }

    [self updateProximity];
    [self sendEventWithName:@"RentalHubAudioRouteChanged" body:[self routeState]];
    resolve([self routeState]);
  });
}

RCT_EXPORT_METHOD(prepareVoiceAudio:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (![[self interruptionState] isEqualToString:@"idle"]) { resolve(@NO); return; }
    AVAudioSession *session = AVAudioSession.sharedInstance;
    NSError *error = nil;
    [session setCategory:AVAudioSessionCategoryPlayAndRecord
                    mode:AVAudioSessionModeVoiceChat
                 options:AVAudioSessionCategoryOptionAllowBluetooth | AVAudioSessionCategoryOptionAllowBluetoothA2DP
                   error:&error];
    if (!error) { self.callActive = YES; [session setActive:YES error:nil]; [self updateProximity]; }
    resolve(@(error == nil));
  });
}

RCT_EXPORT_METHOD(restore:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.callActive = NO; self.videoScreenAwake = NO; [UIDevice currentDevice].proximityMonitoringEnabled = NO; [UIApplication sharedApplication].idleTimerDisabled = NO;
    if (![[self interruptionState] isEqualToString:@"idle"]) { resolve([self routeState]); return; }
    AVAudioSession *session = AVAudioSession.sharedInstance;
    NSError *error = nil;
    [session setCategory:AVAudioSessionCategoryPlayback
                    mode:AVAudioSessionModeDefault
                 options:AVAudioSessionCategoryOptionMixWithOthers
                   error:&error];
    if (!error) [session overrideOutputAudioPort:AVAudioSessionPortOverrideNone error:&error];
    if (error) {
      reject(@"AUDIO_ROUTE_FAILED", error.localizedDescription, error);
      return;
    }
    resolve([self routeState]);
  });
}

@end
