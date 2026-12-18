import { SafeAreaView } from 'react-native-safe-area-context';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import TextInput from './AppTextInput';
import {
  cancelMfaChallenge,
  getMfaState,
  submitMfaCode,
  subscribeMfaChallenge,
} from '../../services/mfaPromptService';
import {colors, radius, typography, typeScale} from '../../theme';
import AppText from '../../components/common/AppText';
import Button from '../../components/common/Button';

// Shown when the server answers 403 MFA_REQUIRED: privileged dashboards need a
// fresh 6-digit TOTP code before they will hand over data.
const MfaCodeModal = () => {
  useInterfaceLanguage();
  const { logout } = useContext(AuthContext);
  const [challenge, setChallenge] = useState(getMfaState());
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => subscribeMfaChallenge(setChallenge), []);

  useEffect(() => {
    if (!challenge.visible) {
      setCode('');
      setSubmitting(false);
    }
  }, [challenge.visible]);

  const handleSubmit = () => {
    const value = code.trim();
    if (value.length !== 6) return;
    setSubmitting(true);
    submitMfaCode(value);
  };

  if (!challenge.visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}} >
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={styles.viewport}>
          <ScrollView style={styles.viewport} contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.iconWrap}>
            <AppText style={styles.icon}>🔐</AppText>
          </View>
          <AppText style={styles.title}>{ui("Two-factor check")}</AppText>
          <AppText style={styles.subtitle}>{ui("This screen is protected by two-factor authentication. Enter the 6-digit code from your authenticator app (e.g. Google Authenticator) to unlock it.")}</AppText>

          <AppText style={styles.label}>{ui("6-digit code")}</AppText>
          <TextInput
            accessibilityLabel={ui("6-digit code")}
            style={styles.input}
            value={code}
            onChangeText={(value) => {
              setCode(value.replace(/[^0-9]/g, '').slice(0, 6));
            }}
            placeholder="123456"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
          />

          {challenge.attempt > 1 ? (
            <AppText style={styles.error}>{ui("That code was not accepted. Codes change every 30 seconds, so try the next one.")}</AppText>
          ) : null}

          <Button
            title={ui("Unlock")}
            onPress={handleSubmit}
            loading={submitting}
            disabled={code.trim().length !== 6}
            style={styles.submitButton}
          />
          {/* No "Not now": cancelling dropped the gate and left the
              protected dashboard usable. Sign-out is the only exit
              besides entering the code. */}
          <Button title={ui("Sign out")} variant="outline" onPress={() => { cancelMfaChallenge(); logout(); }} style={styles.cancelButton} />
        </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 26, 61, 0.6)',
  },
  viewport: { flex: 1 },
  dialogContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  sheet: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: 24,

    padding: 20,

  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    width: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceBlue,
    alignSelf: 'center',
  },
  icon: {fontSize: 28},
  title: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 28,
    textAlign: 'center',
    marginTop: 14,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
  },
  label: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.ink,
    fontFamily: typography.medium,
    fontSize: typeScale.lg,
    lineHeight: 28,
    letterSpacing: 0.8,
    textAlign: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  error: {
    color: colors.danger,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 10,
  },
  submitButton: {
    marginTop: 18,
  },
  cancelButton: {
    marginTop: 10,
  },
});

export default MfaCodeModal;
