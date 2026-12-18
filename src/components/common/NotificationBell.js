import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import AppText from './AppText';
import { colors, typography } from '../../theme';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';

const NotificationBell = ({ variant = 'dark', style }) => {
  useInterfaceLanguage();
  const navigation = useNavigation();
  const { hitSlop } = useAccessibilityPreferences();
  // Bell badge = notifications only; unread messages belong on the Messages tab.
  const { unreadNotifications: unreadCount } = useUnreadActivity();
  // Never render a bell whose destination this navigator does not have.
  const routeNames = navigation.getState?.()?.routeNames || [];
  if (routeNames.length && !routeNames.includes('Notifications')) return null;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={unreadCount > 0 ? `${ui("Notifications")}, ${unreadCount}` : ui("Notifications")}
      activeOpacity={0.85}
      hitSlop={hitSlop}
      onPress={() => navigation.navigate('Notifications')}
      style={[styles.button, variant === 'light' && styles.buttonLight, style]}
    >
      <Icon
        name="notifications-outline"
        size={20}
        color={variant === 'light' ? colors.navy : colors.white}
      />
      {unreadCount > 0 ? (
        <View style={styles.badge}>
          <AppText style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</AppText>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.navySoft,
    borderRadius: 24,
    height: 48,
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    width: 48,
  },
  buttonLight: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontFamily: typography.bold,
    fontSize: 10,
    lineHeight: 12,
  },
});

export default NotificationBell;
