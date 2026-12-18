#!/usr/bin/env node
// Confirmed decisions 2026-12-18 (APK + iOS shared code):
// headset only for people who need help (staff use Profile), contact in-app
// free vs telephone credit, diaspora USD / Nigeria naira, recruitment cards
// show details, swipe incoming call away = decline, app-icon badge removed.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failures += 1;
};

const header = read('src/hooks/useAdminNotificationHeader.js');
check('headset header only agent/lawyer tiers', header.includes("['agent', 'lawyer', 'state_lawyer', 'zonal_lawyer', 'super_lawyer']") && header.includes('showHelp ? <HeadphoneSupportButton'));
check('staff avatar opens Profile (help entrance)', header.includes("navigation.navigate('Profile')"));

const contact = read('src/screens/shared/ContactWidgetScreen.js');
check('contact in-app call labelled free', contact.includes('Free in-app call to a support agent'));
check('contact telephone call labelled phone credit', contact.includes('Telephone call — phone credit may apply'));

const flags = read('src/components/admin/FlagsSection.js');
check('diaspora USD, Nigeria naira wording', flags.includes('USD pricing; Nigeria registrations stay in naira (₦)') && flags.includes('diaspora (abroad) account is created; Nigeria accounts pay in naira (₦)'));

const recruitment = read('src/screens/shared/RecruitmentAdminScreen.js');
for (const key of ['volunteers', 'applicants', 'fees', 'interviews', 'averageScore']) {
  check(`recruitment ${key} card opens details`, recruitment.includes(`onPress={metricDetails.${key}}`));
}
check('recruitment details modal rendered', recruitment.includes('RECRUITMENT DETAILS') && recruitment.includes('visible={Boolean(metricDetail)}'));

const call = read('src/components/calls/NativeCallOverlay.js');
check('swipe incoming call declines', call.includes('PanResponder.create') && call.includes("call?.direction !== 'incoming'") && call.includes('rejectCallRef.current?.(call.callId)'));
check('swipe hint shown', call.includes('Swipe sideways to decline'));

const badge = read('src/services/appBadgeService.js');
const push = read('src/services/pushNotificationService.js');
check('app-icon badge cleared, never set', badge.includes('setBadgeCountAsync(0)') && !/setBadgeCountAsync\((?!0\))/.test(badge));
check('push badge off', push.includes('shouldSetBadge: false') && push.includes('showBadge: false'));

if (failures) { console.error(`${failures} check(s) failed`); process.exit(1); }
console.log('All confirmed-decision checks passed');
