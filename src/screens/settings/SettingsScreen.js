import CallSoundSettings from '../../components/calls/CallSoundSettings';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import TextInput from '../../components/common/AppTextInput';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import { useTour } from '../../context/TourContext';
import { useLanguage } from '../../context/LanguageContext';
import { userService } from '../../services/userService';
import { getErrorMessage } from '../../utils/http';
import {
  ActionRow,
  DashboardHero,
  DashboardNotice,
  DashboardScreen,
  DashboardSection,
} from '../../components/dashboard/DashboardKit';
import { colors, typography, typeScale } from '../../theme';
import {
  DEFAULT_APP_SETTINGS,
  getSyncedAppSettings,
  resetAppSettings,
  saveAppSettings,
  syncNotificationPreferences,
} from '../../services/appSettingsService';
import {
  getMobileAppVersion,
  trackMobileEvent,
} from '../../services/mobileDiagnosticsService';
import { checkForAppUpdate, getDirectApkUrl, startAppUpdate } from '../../services/appUpdateService';

import AppText from '../../components/common/AppText';
const labels = {
  pushMessages: 'Messages',
  pushPayments: 'Payments',
  pushApplications: 'Applications',
  pushBookings: 'Bookings',
  adminAlerts: 'Admin work alerts',
  updateAlerts: 'App update alerts',
  spokenNotificationsEnabled: 'Talking alerts',
  notificationBadges: 'App icon badges',
  weakNetworkWarnings: 'Weak-network warnings',
  largerText: 'Larger text',
  reduceMotion: 'Reduce motion',
};

const SettingsScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user, logout } = useContext(AuthContext);
  const { replayTour, tourEligible } = useTour();
  const { language, languages, setLanguage, t, languageSelectionEnabled } = useLanguage();
  const [settings, setSettings] = useState(DEFAULT_APP_SETTINGS);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [versionState, setVersionState] = useState(null);
  const [checkingVersion, setCheckingVersion] = useState(false);

  useLayoutEffect(() => {
    // Always show the header so the back arrow is available, and add an explicit
    // one when this screen has no stack entry to go back to.
    navigation.setOptions({
      headerShown: true,
      headerLeft: navigation.canGoBack()
        ? undefined
        : () => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={ui("Go back")}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('Profile')}
              style={styles.headerBack}
            >
              <Icon name="arrow-back" size={22} color={colors.navy} />
            </TouchableOpacity>
          ),
    });
  }, [navigation, interfaceLanguage]);

  useEffect(() => {
    let active = true;
    getSyncedAppSettings()
      .then((nextSettings) => {
        if (!active) return;
        setSettings(nextSettings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const checkForUpdates = async () => {
    setCheckingVersion(true);
    try {
      const nextVersionState = await checkForAppUpdate();
      setVersionState(nextVersionState);
      trackMobileEvent('app_version_checked', {
        screen: 'Settings',
        update_available: Boolean(nextVersionState?.update_available),
        update_required: Boolean(nextVersionState?.update_required),
      });
      Toast.show({
        type: nextVersionState?.update_available ? 'info' : 'success',
        text1: nextVersionState?.message || ui("Version checked"),
      });
    } catch (error) {
      setVersionState(null);
      Toast.show({
        type: 'error',
        text1: ui("Version check failed"),
        text2: getErrorMessage(error, 'Could not check for updates'),
      });
    } finally {
      setCheckingVersion(false);
    }
  };

  const openStoreLink = async () => {
    if (!versionState) {
      Toast.show({
        type: 'info',
        text1: ui("Check updates first"),
        text2: ui("Run the update check before starting an app update."),
      });
      return;
    }
    try {
      const result = await startAppUpdate(versionState);
      if (result?.reason === 'install-permission-required') {
        Toast.show({
          type: 'info',
          text1: ui("Permission needed"),
          text2: ui("Enable APK installs for RentalHub, then tap update again."),
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not start update"),
        text2: getErrorMessage(error, 'Try again when your connection is stable.'),
      });
    }
  };

  const updateSetting = async (key, value) => {
    const next = { ...settings, [key]: value };
    if (key === 'spokenNotificationsEnabled' && value) {
      next.spokenNotificationLanguage = ['en', 'ha', 'ig', 'yo'].includes(language) ? language : 'en';
    }
    setSettings(next);
    await saveAppSettings(next);
    trackMobileEvent('setting_changed', {
      setting: key,
      enabled: Boolean(value),
      screen: 'Settings',
    });
    if (key.startsWith('push') || key.startsWith('spoken') || key === 'adminAlerts') {
      try {
        const synced = await syncNotificationPreferences(next);
        setSettings(synced);
        Toast.show({ type: 'success', text1: ui("Preference synced") });
        return;
      } catch {
        Toast.show({
          type: 'info',
          text1: ui("Saved on this device"),
          text2: ui("Server sync will retry when your connection is stable."),
        });
        return;
      }
    }
    Toast.show({ type: 'success', text1: ui("Setting saved") });
  };

  const confirmLogout = () => {
    Alert.alert(ui("Logout"), ui("Do you want to sign out of this device?"), [
      { text: ui("Cancel"), style: 'cancel' },
      { text: ui("Logout"), style: 'destructive', onPress: logout },
    ]);
  };

  const resetLocalSettings = () => {
    Alert.alert(ui("Reset app settings"), ui("This resets local notification and tour preferences on this device."), [
      { text: ui("Cancel"), style: 'cancel' },
      {
        text: ui("Reset"),
        style: 'destructive',
        onPress: async () => {
          const next = await resetAppSettings();
          setSettings(next);
          Toast.show({ type: 'success', text1: ui("Local settings reset") });
        },
      },
    ]);
  };

  const selectLanguage = async (nextLanguage) => {
    if (nextLanguage === language) return;
    const result = await setLanguage(nextLanguage);
    const nextSettings = { ...settings, language: result.language };
    if (settings.spokenNotificationsEnabled) {
      nextSettings.spokenNotificationLanguage = ['en', 'ha', 'ig', 'yo'].includes(result.language) ? result.language : 'en';
    }
    setSettings(nextSettings);
    await saveAppSettings(nextSettings);
    if (settings.spokenNotificationsEnabled) {
      try {
        const synced = await syncNotificationPreferences(nextSettings);
        setSettings(synced);
      } catch (_error) {}
    }
    Toast.show({ type: 'success', text1: t('settings.languageSaved') });

  };

  const closeDeleteModal = () => {
    if (deletingAccount) return;
    setDeleteModalVisible(false);
    setDeletePassword('');
  };

  const confirmDeleteAccount = () => {
    if (!deletePassword.trim()) {
      Toast.show({
        type: 'error',
        text1: ui("Password required"),
        text2: ui("Enter your current password to continue."),
      });
      return;
    }

    Alert.alert(
      ui("Permanently delete account?"),
      ui("Your account will be deactivated. Active listings, tenancies, disputes or pending payments may block deletion."),
      [
        { text: ui("Cancel"), style: 'cancel' },
        {
          text: ui("Delete account"),
          style: 'destructive',
          onPress: async () => {
            setDeletingAccount(true);
            try {
              await userService.deleteAccount(deletePassword);
              trackMobileEvent('account_deleted', { screen: 'Settings' });
              Toast.show({
                type: 'success',
                text1: ui("Account deleted"),
                text2: ui("You have been signed out of this device."),
              });
              setDeleteModalVisible(false);
              setDeletePassword('');
              logout();
            } catch (error) {
              Toast.show({
                type: 'error',
                text1: ui("Deletion blocked"),
                text2: getErrorMessage(error, 'Could not delete your account'),
              });
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ]
    );
  };

  const notificationKeys = [
    'pushMessages',
    'pushPayments',
    'pushApplications',
    'pushBookings',
    'spokenNotificationsEnabled',
    ...(String(user?.user_type || '').includes('admin') ? ['adminAlerts'] : []),
  ];

  return (
    <DashboardScreen>
      <DashboardHero
        eyebrow={ui("APP SETTINGS")}
        title={ui("Control your RentalHub app")}
        subtitle={ui("Manage notifications, privacy shortcuts, security actions and the mobile tour from one native screen.")}
        icon="settings-outline"
        tourTarget="tour_settings"
      />

      <DashboardNotice
        title={ui("Synced preferences")}
        message={ui("Notification switches are saved on this device and synced to your account when the server is reachable.")}
      />

      {languageSelectionEnabled !== false && <DashboardSection
        title={t('settings.languageSection')}
        subtitle={t('settings.languageHelp')}
      >
        <View accessibilityRole="radiogroup" style={styles.languageGrid}>
          {languages.map((option) => {
            const selected = language === option.code;
            return (
              <TouchableOpacity
                accessibilityLabel={ui("{value0}: {value1}", {value0: (option.label), value1: (option.nativeLabel)})}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                key={option.code}
                onPress={() => selectLanguage(option.code)}
                style={[
                  styles.languageOption,
                  selected && styles.languageOptionSelected,
                ]}
              >
                <AppText
                  style={[
                    styles.languageOptionText,
                    selected && styles.languageOptionTextSelected,
                  ]}
                >
                  {option.nativeLabel}
                </AppText>
                {selected ? (
                  <Icon name="checkmark-circle" size={18} color={colors.blue} />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </DashboardSection>}

      <CallSoundSettings />
      <DashboardSection title={ui("Notification preferences")}>
        {notificationKeys.map((key) => (
          <View key={key} style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <AppText style={styles.switchTitle}>{labels[key]}</AppText>
              <AppText style={styles.switchSubtitle}>
                {key === 'spokenNotificationsEnabled'
                  ? ui("Speak important alerts even when the phone screen is off. The phone uses its built-in voice.")
                  : <>{ui("Allow native alerts for ")}{labels[key].toLowerCase()}.</>}
              </AppText>
            </View>
            <Switch
              value={settings[key]}
              onValueChange={(value) => updateSetting(key, value)}
              trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
              thumbColor={settings[key] ? colors.blue : colors.white}
            />
          </View>
        ))}
      </DashboardSection>

      <DashboardSection title={ui("Security and privacy")}>
        <ActionRow
          title={ui("Profile and biometric login")}
          subtitle={ui("Update profile, verification photo and biometric unlock.")}
          icon="finger-print-outline"
          onPress={() => navigation.navigate('Profile')}
          tourTarget="settings_profile_biometric"
        />
        <ActionRow
          title={ui("Privacy Policy")}
          subtitle={ui("Review how RentalHub handles and protects personal data.")}
          icon="lock-closed-outline"
          onPress={() => navigation.navigate('PublicInfo', { page: 'privacy' })}
          tourTarget="settings_privacy"
        />
        <ActionRow
          title={ui("Terms summary")}
          subtitle={ui("Review the mobile terms summary.")}
          icon="document-text-outline"
          onPress={() => navigation.navigate('PublicInfo', { page: 'terms' })}
          tourTarget="settings_terms"
        />
      </DashboardSection>

      <DashboardSection title={ui("App experience")}>
        <View style={styles.switchRow}>
          <View style={styles.switchCopy}>
            <AppText style={styles.switchTitle}>{labels.weakNetworkWarnings}</AppText>
            <AppText style={styles.switchSubtitle}>{ui("Show a banner when API requests detect poor connectivity.")}</AppText>
          </View>
          <Switch
            value={settings.weakNetworkWarnings}
            onValueChange={(value) => updateSetting('weakNetworkWarnings', value)}
            trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
            thumbColor={settings.weakNetworkWarnings ? colors.blue : colors.white}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchCopy}>
            <AppText style={styles.switchTitle}>{labels.updateAlerts}</AppText>
            <AppText style={styles.switchSubtitle}>{ui("Show a native banner or dot when a newer RentalHub APK is available.")}</AppText>
          </View>
          <Switch
            value={settings.updateAlerts}
            onValueChange={(value) => updateSetting('updateAlerts', value)}
            trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
            thumbColor={settings.updateAlerts ? colors.blue : colors.white}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchCopy}>
            <AppText style={styles.switchTitle}>{labels.notificationBadges}</AppText>
            <AppText style={styles.switchSubtitle}>{ui("Allow RentalHub to show home-screen badge counts for unread account activity.")}</AppText>
          </View>
          <Switch
            value={settings.notificationBadges}
            onValueChange={(value) => updateSetting('notificationBadges', value)}
            trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
            thumbColor={settings.notificationBadges ? colors.blue : colors.white}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchCopy}>
            <AppText style={styles.switchTitle}>{labels.largerText}</AppText>
            <AppText style={styles.switchSubtitle}>{ui("Increase text size throughout the app.")}</AppText>
          </View>
          <Switch
            value={settings.largerText}
            onValueChange={(value) => updateSetting('largerText', value)}
            trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
            thumbColor={settings.largerText ? colors.blue : colors.white}
          />
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchCopy}>
            <AppText style={styles.switchTitle}>{labels.reduceMotion}</AppText>
            <AppText style={styles.switchSubtitle}>{ui("Reduce splash and guided-tour animations for calmer navigation.")}</AppText>
          </View>
          <Switch
            value={settings.reduceMotion}
            onValueChange={(value) => updateSetting('reduceMotion', value)}
            trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
            thumbColor={settings.reduceMotion ? colors.blue : colors.white}
          />
        </View>
        {tourEligible ? (
          <ActionRow
            title={ui("Replay app tour")}
            subtitle={ui("Open the guided mobile walkthrough again.")}
            icon="map-outline"
            onPress={replayTour}
            tourTarget="settings_replay"
          />
        ) : null}
        <ActionRow
          title={ui("Reset local settings")}
          subtitle={ui("Restore this device’s app settings to default.")}
          icon="refresh-outline"
          onPress={resetLocalSettings}
          tourTarget="settings_reset"
        />
      </DashboardSection>

      <DashboardSection title={ui("App updates")}>
        <View style={styles.versionCard}>
          <View style={styles.versionTop}>
            <View style={styles.versionCopy}>
              <AppText style={styles.versionTitle}>{ui("RentalHub app version")}</AppText>
              <AppText style={styles.versionMeta}>{ui("Installed: ")}{getMobileAppVersion() || ui("Unknown")}</AppText>
              {versionState?.latest_version ? (
                <AppText style={styles.versionMeta}>{ui("Latest: ")}{versionState.latest_version}</AppText>
              ) : null}
            </View>
            <View
              style={[
                styles.versionBadge,
                versionState?.update_required ? styles.versionBadgeDanger : null,
                versionState?.update_available && !versionState?.update_required ? styles.versionBadgeWarning : null,
              ]}
            >
              <AppText
                style={[
                  styles.versionBadgeText,
                  versionState?.update_required ? styles.versionBadgeTextDanger : null,
                  versionState?.update_available && !versionState?.update_required ? styles.versionBadgeTextWarning : null,
                ]}
              >
                {versionState?.update_required
                  ? ui("Required")
                  : versionState?.update_available
                    ? ui("Update")
                    : ui('Current')}
              </AppText>
            </View>
          </View>
          <AppText style={styles.versionMessage}>
            {versionState?.message || ui('Check whether a newer app version is available before release testing.')}
          </AppText>
          <View style={styles.versionActions}>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={checkingVersion}
              onPress={checkForUpdates}
              style={styles.versionButton}
            >
              {checkingVersion ? <ActivityIndicator color={colors.blue} /> : <Icon name="refresh-outline" size={15} color={colors.blue} />}
              <AppText style={styles.versionButtonText}>{checkingVersion ? ui('Checking...') : ui('Check update')}</AppText>
            </TouchableOpacity>
            {versionState?.update_available ? (
              <TouchableOpacity accessibilityRole="button" onPress={openStoreLink} style={styles.versionButtonPrimary}>
                <Icon name="download-outline" size={15} color={colors.white} />
                <AppText style={styles.versionButtonPrimaryText}>
                  {getDirectApkUrl(versionState) ? ui('Install update') : ui('Update now')}
                </AppText>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </DashboardSection>

      <DashboardSection title={ui("Account")}>
        <ActionRow
          title={ui("Account deletion")}
          subtitle={ui("Delete this account after password confirmation and server safety checks.")}
          icon="trash-outline"
          badge="Secure"
          onPress={() => setDeleteModalVisible(true)}
          tourTarget="settings_account"
        />
        <ActionRow
          title={ui("Logout")}
          subtitle={ui("Sign out from this device.")}
          icon="log-out-outline"
          onPress={confirmLogout}
        />
      </DashboardSection>
      <Modal visible={deleteModalVisible} transparent animationType="slide" onRequestClose={closeDeleteModal}>
        <Pressable style={styles.modalBackdrop} onPress={closeDeleteModal}>
          <Pressable style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <AppText style={styles.modalTitle}>{ui("Delete account")}</AppText>
                <AppText style={styles.modalSubtitle}>{ui("This is protected by password confirmation.")}</AppText>
              </View>
              <TouchableOpacity
                accessibilityLabel={ui("Close account deletion")}
                accessibilityRole="button"
                disabled={deletingAccount}
                onPress={closeDeleteModal}
              >
                <Icon name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.warningBox}>
              <Icon name="warning-outline" size={20} color={colors.danger} />
              <AppText style={styles.warningText}>{ui("We will not delete accounts with active property listings, tenancies, ongoing disputes or pending payments.")}</AppText>
            </View>

            <AppText style={styles.inputLabel}>{ui("Current password")}</AppText>
            <TextInput
              accessibilityLabel={ui("Current password for account deletion")}
              autoCapitalize="none"
              onChangeText={setDeletePassword}
              placeholder={ui("Enter current password")}
              placeholderTextColor={colors.muted}
              secureTextEntry
              style={styles.input}
              value={deletePassword}
            />

            <TouchableOpacity
              accessibilityRole="button"
              disabled={deletingAccount}
              onPress={confirmDeleteAccount}
              style={[styles.deleteButton, deletingAccount ? styles.disabled : null]}
            >
              {deletingAccount ? <ActivityIndicator color={colors.white} /> : <Icon name="trash-outline" size={18} color={colors.white} />}
              <AppText style={styles.deleteButtonText}>{deletingAccount ? ui("Deleting...") : ui("Delete account")}</AppText>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  headerBack: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  languageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  languageOption: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  languageOptionSelected: {
    backgroundColor: colors.surfaceBlue,
    borderColor: colors.blue,
  },
  languageOptionText: {
    color: colors.text,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  languageOptionTextSelected: {
    color: colors.blue,
  },
  switchRow: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  switchCopy: {
    flex: 1,
  },
  switchTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  switchSubtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 3,
  },
  versionCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  versionTop: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  versionCopy: {
    flex: 1,
  },
  versionTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  versionMeta: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 3,
  },
  versionBadge: {
    backgroundColor: '#ECFDF3',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  versionBadgeWarning: {
    backgroundColor: '#FEF3C7',
  },
  versionBadgeDanger: {
    backgroundColor: '#FEF2F2',
  },
  versionBadgeText: {
    color: colors.success,
    fontFamily: typography.bold,
    fontSize: 13,
  },
  versionBadgeTextWarning: {
    color: '#92400E',
  },
  versionBadgeTextDanger: {
    color: colors.danger,
  },
  versionMessage: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 10,
  },
  versionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 12,
  },
  versionButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  versionButtonText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  versionButtonPrimary: {
    alignItems: 'center',
    backgroundColor: colors.blue,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  versionButtonPrimaryText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(7, 26, 61, 0.55)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
  },
  modalSubtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 3,
  },
  warningBox: {
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    padding: 12,
  },
  warningText: {
    color: colors.danger,
    flex: 1,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  inputLabel: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginBottom: 6,
    marginTop: 16,
  },
  input: {
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    color: colors.ink,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  deleteButton: {
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 14,
  },
  deleteButtonText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  disabled: {
    opacity: 0.65,
  },
});

export default SettingsScreen;
