import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import TextInput from '../../components/common/AppTextInput';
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
import { superAdminService } from '../../services/superAdminService';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import AppText from '../../components/common/AppText';

const formatWhen = (value) => {
  if (!value) return ui("Never");
  try {
    return new Date(value).toLocaleString();
  } catch (error) {
    return ui("Unknown");
  }
};

const sessionStatus = (session) => {
  if (session.revoked_at) return { label: ui("Revoked"), color: colors.danger };
  if (session.parked_at) return { label: ui("Parked"), color: colors.warning };
  return { label: ui("Active"), color: colors.success };
};

const SecurityDevicesScreen = () => {
  useInterfaceLanguage();
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const load = useCallback(async (term = '') => {
    setLoading(true);
    try {
      const response = await superAdminService.getSecurityDevices({
        q: String(term || '').trim(),
        limit: 100,
      });
      setData(response?.data || null);
      setError('');
    } catch (requestError) {
      setError(getErrorMessage(requestError, ui("Could not load security devices.")));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load('');
    }, [load])
  );

  const revokeSession = (session) => {
    const name = session.user_name || ui("this user");
    Alert.alert(
      ui("Sign out browser?"),
      ui("Sign out {value0} from {value1}? That browser will need to sign in again.", {
        value0: name,
        value1: session.device_label,
      }),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Sign out"),
          style: 'destructive',
          onPress: async () => {
            setBusyKey(`session:${session.id}`);
            try {
              await superAdminService.revokeSecuritySession(session.id);
              Toast.show({ type: 'success', text1: ui("Browser session signed out.") });
              await load(query);
            } catch (requestError) {
              Toast.show({
                type: 'error',
                text1: ui("Could not sign out that browser session."),
                text2: getErrorMessage(requestError, ui("Please try again.")),
              });
            } finally {
              setBusyKey('');
            }
          },
        },
      ]
    );
  };

  const removeAppDevice = (device) => {
    const name = device.user_name || ui("this user");
    Alert.alert(
      ui("Remove app device?"),
      ui("Remove {value0}'s {value1}? It will stop receiving push notifications until it registers again.", {
        value0: name,
        value1: device.device_label,
      }),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Remove"),
          style: 'destructive',
          onPress: async () => {
            setBusyKey(`device:${device.id}`);
            try {
              await superAdminService.removeSecurityDevice(device.id);
              Toast.show({ type: 'success', text1: ui("App device removed.") });
              await load(query);
            } catch (requestError) {
              Toast.show({
                type: 'error',
                text1: ui("Could not remove that app device."),
                text2: getErrorMessage(requestError, ui("Please try again.")),
              });
            } finally {
              setBusyKey('');
            }
          },
        },
      ]
    );
  };

  if (loading && !data) {
    return <PremiumCenter loading title={ui("Loading security devices")} />;
  }

  if (!data && error) {
    return (
      <PremiumCenter
        icon="warning-outline"
        tone="danger"
        title={ui("Could not load security devices")}
        message={error}
        actionLabel={ui("Try again")}
        onAction={() => {
          setLoading(true);
          setError('');
          load(query);
        }}
      />
    );
  }

  const sessions = data?.sessions || [];
  const appDevices = data?.app_devices || [];
  const deviceLinks = data?.device_links || [];

  return (
    <PremiumScreen>
      <PremiumHero
        eyebrow={ui("Trust & Safety")}
        title={ui("Security devices")}
        subtitle={ui("Restricted network view of signed-in browsers, push devices and shared device fingerprints.")}
        icon="shield-checkmark-outline"
      />

      <PremiumCard>
        <View style={styles.noticeRow}>
          <Icon name="shield-checkmark-outline" size={20} color={colors.blue} />
          <AppText style={styles.noticeText}>
            {ui("IP addresses are approximate network addresses, not GPS locations. Device fingerprints show which accounts a device has accessed and should be reviewed with the fraud queue when one fingerprint spans many accounts.")}
          </AppText>
        </View>
      </PremiumCard>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <AppText style={styles.summaryLabel}>{ui("Browser sessions")}</AppText>
          <AppText style={styles.summaryValue}>{sessions.length}</AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText style={styles.summaryLabel}>{ui("App devices")}</AppText>
          <AppText style={styles.summaryValue}>{appDevices.length}</AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText style={styles.summaryLabel}>{ui("Fingerprints")}</AppText>
          <AppText style={styles.summaryValue}>{deviceLinks.length}</AppText>
        </View>
      </View>

      <PremiumCard>
        <TextInput
          label={ui("Search")}
          value={query}
          onChangeText={setQuery}
          placeholder={ui("Name, email, IP or device ID")}
          returnKeyType="search"
          onSubmitEditing={() => load(query)}
        />
        <View style={styles.searchActions}>
          <PremiumButton
            title={loading ? ui("Loading…") : ui("Search")}
            icon="search-outline"
            loading={loading}
            onPress={() => load(query)}
            style={styles.searchButton}
          />
          <PremiumButton
            title={ui("Refresh")}
            variant="secondary"
            icon="refresh-outline"
            disabled={loading}
            onPress={() => load(query)}
            style={styles.searchButton}
          />
        </View>
      </PremiumCard>

      {error ? (
        <PremiumCard>
          <AppText style={styles.error}>{error}</AppText>
        </PremiumCard>
      ) : null}

      <PremiumSectionTitle
        title={ui("Browser sessions")}
        subtitle={ui("Signed-in browser tabs, including revoked sessions kept for accountability.")}
      />
      {sessions.length ? (
        sessions.map((session) => {
          const status = sessionStatus(session);
          return (
            <PremiumCard key={session.id}>
              <View style={styles.deviceHeader}>
                <View style={styles.deviceIcon}>
                  <Icon name="desktop-outline" size={20} color={colors.blue} />
                </View>
                <View style={styles.deviceCopy}>
                  <AppText style={styles.deviceTitle}>{session.user_name || ui("Unknown user")}</AppText>
                  <AppText style={styles.userMeta}>{session.email || session.user_id}</AppText>
                  <AppText style={styles.deviceLabel}>{session.device_label}</AppText>
                  <View style={styles.badgeRow}>
                    <StatusPill label={status.label} color={status.color} />
                  </View>
                </View>
              </View>
              <AppText style={styles.detail}>
                {ui("IP")}: <AppText style={styles.detailStrong}>{session.ip_address || ui("Not recorded")}</AppText>
              </AppText>
              <AppText style={styles.meta}>{ui("Last active {value0}", { value0: formatWhen(session.last_used_at) })}</AppText>
              {session.revocation_reason ? (
                <AppText style={styles.meta}>{String(session.revocation_reason).replace(/_/g, ' ')}</AppText>
              ) : null}
              {session.active ? (
                <PremiumButton
                  title={busyKey === `session:${session.id}` ? ui("Signing out…") : ui("Sign out")}
                  variant="danger"
                  icon="log-out-outline"
                  disabled={busyKey === `session:${session.id}` || loading}
                  onPress={() => revokeSession(session)}
                  style={styles.deviceAction}
                />
              ) : (
                <AppText style={styles.meta}>{ui("No action")}</AppText>
              )}
            </PremiumCard>
          );
        })
      ) : (
        <EmptyPanel
          icon="desktop-outline"
          title={ui("No browser sessions found")}
          message={ui("Try a different name, email or IP address.")}
        />
      )}

      <PremiumSectionTitle
        title={ui("App devices")}
        subtitle={ui("Push-notification registrations with the last network address each device used at registration.")}
      />
      {appDevices.length ? (
        appDevices.map((device) => (
          <PremiumCard key={device.id}>
            <View style={styles.deviceHeader}>
              <View style={styles.deviceIcon}>
                <Icon name="phone-portrait-outline" size={20} color={colors.blue} />
              </View>
              <View style={styles.deviceCopy}>
                <AppText style={styles.deviceTitle}>{device.user_name || ui("Unknown user")}</AppText>
                <AppText style={styles.userMeta}>{device.email || device.user_id}</AppText>
                <AppText style={styles.deviceLabel}>{device.device_label}</AppText>
              </View>
            </View>
            <AppText style={styles.detail}>
              {ui("IP")}: <AppText style={styles.detailStrong}>{device.ip_address || ui("Not recorded")}</AppText>
            </AppText>
            <AppText style={styles.meta}>{ui("Last seen {value0}", { value0: formatWhen(device.last_seen_at) })}</AppText>
            <PremiumButton
              title={busyKey === `device:${device.id}` ? ui("Removing…") : ui("Remove device")}
              variant="ghost"
              icon="trash-outline"
              disabled={busyKey === `device:${device.id}` || loading}
              onPress={() => removeAppDevice(device)}
              style={styles.deviceAction}
            />
          </PremiumCard>
        ))
      ) : (
        <EmptyPanel
          icon="phone-portrait-outline"
          title={ui("No app devices found")}
          message={ui("Try a different name, email or IP address.")}
        />
      )}

      <PremiumSectionTitle
        title={ui("Device fingerprints")}
        subtitle={ui("Accounts linked to the same device fingerprint. A fingerprint used by many accounts needs a fraud review.")}
      />
      {deviceLinks.length ? (
        deviceLinks.map((link) => (
          <PremiumCard key={link.id || `${link.user_id}-${link.device_fingerprint}`}>
            <View style={styles.deviceHeader}>
              <View style={styles.deviceIcon}>
                <Icon name="finger-print-outline" size={20} color={colors.blue} />
              </View>
              <View style={styles.deviceCopy}>
                <AppText style={styles.deviceTitle}>{link.user_name || ui("Unknown user")}</AppText>
                <AppText style={styles.userMeta}>{link.email || link.user_id}</AppText>
                <AppText style={styles.deviceLabel}>{link.device_fingerprint}</AppText>
              </View>
            </View>
            <AppText style={styles.meta}>
              {ui("First seen {value0} · Last seen {value1}", {
                value0: formatWhen(link.first_seen),
                value1: formatWhen(link.last_seen),
              })}
            </AppText>
          </PremiumCard>
        ))
      ) : (
        <EmptyPanel
          icon="finger-print-outline"
          title={ui("No device fingerprints found")}
          message={ui("Try a different name, email or IP address.")}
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
  },
  noticeText: {
    color: colors.text,
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 21,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  summaryCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    padding: 12,
  },
  summaryLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  summaryValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.lg,
    lineHeight: 27,
    marginTop: 2,
  },
  searchActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  searchButton: {
    flex: 1,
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
  userMeta: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 1,
  },
  deviceLabel: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.reading,
    lineHeight: 21,
    marginTop: 4,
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

export default SecurityDevicesScreen;
