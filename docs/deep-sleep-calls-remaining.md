# Deep-sleep calls: implemented 2026-12-17, device verification pending

Implemented in code (not device-verified):
1. iOS PushKit VoIP + CallKit: RentalHubVoIP native module (PKPushRegistry,
   CXProvider, report incoming call immediately on VoIP push, answer/end
   actions, audio-session activation), voip background mode, VoIP token
   registered to backend (voip_token).
2. Direct FCM v1 (Android, HIGH priority data, collapse key per call,
   direct_boot_ok, TTL<=45s) + APNs VoIP (topic com.rentalhubng.voip,
   priority 10, expiration<=45s) in backend services/callPushDirect.js,
   config-gated with Expo fallback. FCM token registered from app
   (getDevicePushTokenAsync). Retry push at 15s if no presentation ack
   (call_alert_acks table, ack via notification-presented).
3. Decline-with-message: preset messages on incoming UI, call:reject
   message + notification-decline body.message, caller sees declineMessage.

Exact remaining steps (credentials/devices, cannot be done in code):
- Backend env: FCM_SERVICE_ACCOUNT_JSON (Firebase service account) OR
  FCM_PROJECT_ID/FCM_CLIENT_EMAIL/FCM_PRIVATE_KEY; APNS_KEY_ID,
  APNS_TEAM_ID, APNS_PRIVATE_KEY (.p8), APNS_BUNDLE_ID=com.rentalhubng,
  APNS_ENV=production. Without these, Expo fallback is used.
- Apple Developer: enable Push Notifications + VoIP capability for
  com.rentalhubng, regenerate provisioning profile, create APNs auth key.
- Firebase: google-services.json in Android app (already required for
  Expo/FCM), service account with firebase.messaging send permission.
- Rebuild iOS + Android, test locked/deep-sleep incoming audio+video,
  CallKit answer/end syncing with in-app call state, decline presets,
  15s retry when first push is suppressed.
