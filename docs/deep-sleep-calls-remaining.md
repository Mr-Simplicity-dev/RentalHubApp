# Deep-sleep calls: remaining large work

Done 2026-12-17: ring wake lock, muted-channel fallback, battery/DND/notification readiness in call settings, consistent Reject/Answer order with labels, call-type context.

Not done (large, needs device testing):
1. iOS PushKit VoIP + CallKit: add VoIP entitlement, PKPushRegistry, report CXCallUpdate immediately on push, CXProvider delegate answer/end, audio session activation via CallKit, backend APNs VoIP push (topic .voip) with short TTL. Test on locked iPhone.
2. Direct FCM v1 call push: replace Expo intermediary for call alerts, high priority data message, collapse key per callId, direct_boot_ok, measure push-to-ring latency, second push at ~15s if no presented ack (ack endpoint already exists: notification-presented).
3. Decline-with-message: needs backend message endpoint + UI; not added to avoid fake button.
