import React, { useCallback, useContext, useLayoutEffect } from 'react';
import { Alert, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { AuthContext } from '../context/AuthContext';
import NotificationBell from '../components/common/NotificationBell';
import UserAvatar from '../components/common/UserAvatar';
import HeadphoneSupportButton from '../components/calls/HeadphoneSupportButton';
import { colors } from '../theme';

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

// Header for admin/staff dashboards (agent, lawyer, admin, financial, state,
// service, zonal, recruitment, ...).
// - Bell is always the real NotificationBell: its badge is unread
//   notifications only. Transport/fumigation team alerts live in their
//   workspace screen, not on the bell (audit item 16). The transport/service
//   options are still accepted so existing callers keep working.
// - Profile entry shows the user's real photo via UserAvatar, falling back
//   to their initial (audit item 17), not a generic person icon.
// - Headset button is left in place pending Simple's confirmation
//   (audit item 21).
export default function useAdminNotificationHeader(navigation, _options = {}) {
  const { user, logout } = useContext(AuthContext) || {};

  const confirmLogout = useCallback(() => {
    Alert.alert('Log out', 'Are you sure you want to log out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          if (typeof logout === 'function') logout();
        },
      },
    ]);
  }, [logout]);

  useLayoutEffect(() => {
    const isIos = Platform.OS === 'ios';
    navigation.setOptions({
      headerShown: true,
      headerRight: () => (
        <View style={styles.row}>
          <HeadphoneSupportButton compact={isIos} />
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
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Log out"
            activeOpacity={0.8}
            hitSlop={HIT_SLOP}
            onPress={confirmLogout}
            style={styles.logoutBtn}
          >
            <Icon name="log-out-outline" size={isIos ? 18 : 19} color={colors.white} />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, confirmLogout, user]);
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
  logoutBtn: {
    width: Platform.OS === 'ios' ? 32 : 34,
    height: Platform.OS === 'ios' ? 32 : 34,
    borderRadius: 17,
    backgroundColor: colors.danger || '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
