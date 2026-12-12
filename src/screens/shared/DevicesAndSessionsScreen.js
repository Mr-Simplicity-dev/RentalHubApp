import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {
  EmptyPanel,
  PremiumButton,
  PremiumCard,
  PremiumCenter,
  PremiumHero,
  PremiumScreen,
  PremiumSectionTitle,
  StatusPill,
} from '../../components/common/PremiumLayout';
import { userService } from '../../services/userService';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import AppText from '../../components/common/AppText';

const formatWhen = (value) => {
  if (!value) return ui("Not recorded");
  try {
    return new Date(value).toLocaleString();
  } catch (error) {
    return ui("Not recorded");
  }
};

const DevicesAndSessionsScreen = () => {
  useInterfaceLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      const response = await userService.getSecurityDevices();
      setData(response?.data || null);
      setError('');
    } catch (requestError) {
      setError(getErrorMessage(requestError, ui("Could not load your devices and sessions.")));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const signOutSession = (session) => {
    Alert.alert(
      ui("Sign out browser?"),
      ui("Sign out {value0}? That browser will need to sign in again.", {
        value0: session.device_label,
      }),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Sign out"),
          style: 'destructive',
          onPress: async () => {
            setBusy(session.id);
            try {
              await userService.revokeSecuritySession(session.id);
              Toast.show({ type: 'success', text1: ui("Browser signed out.") });
              await load(true);
            } catch (requestError) {
              Toast.show({
                type: 'error',
                text1: ui("Could not sign out that browser."),
                text2: getErrorMessage(requestError, ui("Please try again.")),
              });
            } finally {
              setBusy('');
            }
          },
        },
      ]
    );
  };

  const removeDevice = (device) => {
    Alert.alert(
      ui("Remove app device?"),
      ui("Remove {value0}? It will stop receiving push notifications.", {
        value0: device.device_label,
      }),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Remove"),
          style: 'destructive',
          onPress: async () => {
            setBusy(`device:${device.id}`);
            try {
              await userService.removeSecurityDevice(device.id);
              Toast.show({ type: 'success', text1: ui("App device removed.") });
              await load(true);
            } catch (requestError) {
              Toast.show({
                type: 'error',
                text1: ui("Could not remove that app device."),
                text2: getErrorMessage(requestError, ui("Please try again.")),
              });
            } finally {
              setBusy('');
            }
          },
        },
      ]
    );
  };

  if (loading && !data) {
    return <PremiumCenter loading title={ui("Loading your devices")} />;
  }

  if (!data && error) {
    return (
      <PremiumCenter
        icon="warning-outline"
        tone="danger"
        title={ui("Could not load your devices")}
        message={error}
        actionLabel={ui("Try again")}
        onAction={() => {
          setLoading(true);
          setError('');
          load();
        }}
      />
    );
  }

  const sessions = data?.sessions || [];
  const appDevices = data?.app_devices || [];
  const retentionDays = data?.privacy?.ip_retention_days || 180;
  const privacyMessage =
    data?.privacy?.message ||
    ui("IP addresses are approximate network addresses, not GPS locations.");

  return (
    <PremiumScreen>
      <PremiumHero
        eyebrow={ui("Account security")}
        title={ui("Devices & sessions")}
        subtitle={ui("See where your account is signed in, check the network address each device used, and sign out anything you do not recognise.")}
        icon="shield-checkmark-outline"
      />

      <PremiumCard>
        <View style={styles.noticeRow}>
          <Icon name="shield-checkmark-outline" size={20} color={colors.blue} />
          <AppText style={styles.noticeText}>{privacyMessage}</AppText>
        </View>
        <AppText style={styles.noticeText}>
          {ui("We remove IP and device details from old request logs after {value0} days. If you see a device you do not recognise, sign it out and change your password.", {
            value0: retentionDays,
          })}
        </AppText>
        <PremiumButton
          title={ui("Refresh")}
          variant="secondary"
          icon="refresh-outline"
          loading={refreshing}
          onPress={() => load(true)}
          style={styles.refreshButton}
        />
      </PremiumCard>

      {error ? (
        <PremiumCard>
          <AppText style={styles.error}>{error}</AppText>
        </PremiumCard>
      ) : null}

      <PremiumSectionTitle
        title={ui("Browser sessions")}
        subtitle={ui("Each row is a separate browser that is currently signed in.")}
      />
      {sessions.length ? (
        sessions.map((session) => (
          <PremiumCard key={session.id}>
            <View style={styles.deviceHeader}>
              <View style={styles.deviceIcon}>
                <Icon name="desktop-outline" size={20} color={colors.blue} />
              </View>
              <View style={styles.deviceCopy}>
                <AppText style={styles.deviceTitle}>{session.device_label}</AppText>
                <View style={styles.badgeRow}>
                  {session.is_current ? (
                    <StatusPill label={ui("This browser")} color={colors.success} />
                  ) : null}
                  {session.impersonation ? (
                    <StatusPill label={ui("Impersonation")} color={colors.warning} />
                  ) : null}
                </View>
              </View>
            </View>
            <AppText style={styles.detail}>
              {ui("IP")}: <AppText style={styles.detailStrong}>{session.ip_address || ui("Not recorded")}</AppText>
            </AppText>
            <AppText style={styles.meta}>
              {ui("Last active {value0} · Signed in {value1}", {
                value0: formatWhen(session.last_used_at),
                value1: formatWhen(session.created_at),
              })}
            </AppText>
            <PremiumButton
              title={session.is_current ? ui("Current browser") : busy === session.id ? ui("Signing out…") : ui("Sign out")}
              variant={session.is_current ? 'secondary' : 'danger'}
              icon={session.is_current ? 'checkmark-circle-outline' : 'log-out-outline'}
              disabled={session.is_current || busy === session.id}
              onPress={() => signOutSession(session)}
              style={styles.deviceAction}
            />
          </PremiumCard>
        ))
      ) : (
        <EmptyPanel
          icon="desktop-outline"
          title={ui("No active browser sessions")}
          message={ui("Sign in on a browser and it will appear here with its last network address.")}
        />
      )}

      <PremiumSectionTitle
        title={ui("App devices")}
        subtitle={ui("Phones and tablets registered for push notifications. Removing a device stops its alerts until it registers again.")}
      />
      {appDevices.length ? (
        appDevices.map((device) => (
          <PremiumCard key={device.id}>
            <View style={styles.deviceHeader}>
              <View style={styles.deviceIcon}>
                <Icon name="phone-portrait-outline" size={20} color={colors.blue} />
              </View>
              <View style={styles.deviceCopy}>
                <AppText style={styles.deviceTitle}>{device.device_label}</AppText>
              </View>
            </View>
            <AppText style={styles.detail}>
              {ui("IP")}: <AppText style={styles.detailStrong}>{device.ip_address || ui("Not recorded yet")}</AppText>
            </AppText>
            <AppText style={styles.meta}>
              {ui("Last seen {value0} · Added {value1}", {
                value0: formatWhen(device.last_seen_at),
                value1: formatWhen(device.created_at),
              })}
            </AppText>
            <PremiumButton
              title={busy === `device:${device.id}` ? ui("Removing…") : ui("Remove device")}
              variant="ghost"
              icon="trash-outline"
              disabled={busy === `device:${device.id}`}
              onPress={() => removeDevice(device)}
              style={styles.deviceAction}
            />
          </PremiumCard>
        ))
      ) : (
        <EmptyPanel
          icon="phone-portrait-outline"
          title={ui("No app devices registered")}
          message={ui("Install the mobile app and allow notifications to see the device here.")}
        />
      )}
    </PremiumScreen>
  );
};

const styles = StyleSheet.create({
  noticeRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  noticeText: {
    color: colors.text,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 21,
  },
  refreshButton: {
    marginTop: 12,
  },
  error: {
    color: colors.danger,
    fontFamily: typography.medium,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  deviceHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
  },
  deviceIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.sm,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  deviceCopy: {
    flex: 1,
  },
  deviceTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.base,
    lineHeight: 24,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  detail: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 21,
    marginTop: 10,
  },
  detailStrong: {
    color: colors.ink,
    fontFamily: typography.semibold,
  },
  meta: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 4,
  },
  deviceAction: {
    marginTop: 12,
  },
});

export default DevicesAndSessionsScreen;
