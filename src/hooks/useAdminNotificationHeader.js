import React, { useContext, useLayoutEffect } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { AuthContext } from '../context/AuthContext';
import NotificationBell from '../components/common/NotificationBell';
import UserAvatar from '../components/common/UserAvatar';
import HeadphoneSupportButton from '../components/calls/HeadphoneSupportButton';

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

// Header for admin/staff dashboards (agent, lawyer, admin, financial, state,
// service, zonal, recruitment, ...).
// - Bell is always the real NotificationBell: its badge is unread
//   notifications only. Transport/fumigation team alerts live in their
//   workspace screen, not on the bell (audit item 16). The transport/service
//   options are still accepted so existing callers keep working.
// - Profile entry shows the user's real photo via UserAvatar, falling back
//   to their initial (audit item 17), not a generic person icon.
// - Headset/help is shown to Agent and Lawyer tiers and to Super Admin
//   (Simple reported the Super Admin headphone icon not displaying,
//   2026-12-18). Other admin/financial/state/zonal/service/recruitment
//   headers carry no help button. Tenant/Landlord and Marketing keep
//   their own headers with help.
// - No separate logout icon; the avatar opens Profile, where logout lives.
export default function useAdminNotificationHeader(navigation, _options = {}) {
  const { user } = useContext(AuthContext) || {};


  const role = String(user?.user_type || '').trim().toLowerCase();
  const showHelp = ['agent', 'lawyer', 'state_lawyer', 'zonal_lawyer', 'super_lawyer', 'super_admin'].includes(role);

  useLayoutEffect(() => {
    const isIos = Platform.OS === 'ios';
    navigation.setOptions({
      headerShown: true,
      headerRight: () => (
        <View style={styles.row}>
          {showHelp ? <HeadphoneSupportButton compact={isIos} /> : null}
          <NotificationBell />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile"
            activeOpacity={0.8}
            hitSlop={HIT_SLOP}
            onPress={() => navigation.navigate('Profile')}
            style={styles.avatarBtn}
          >
            <UserAvatar user={user} size={isIos ? 30 : 32} interactive={false} />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, user, showHelp]);
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Platform.OS === 'ios' ? 5 : 6,
    minHeight: 38,
    paddingRight: Platform.OS === 'ios' ? 2 : 0,
  },
  avatarBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
