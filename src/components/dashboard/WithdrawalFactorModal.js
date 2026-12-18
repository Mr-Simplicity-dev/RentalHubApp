import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import Input from '../common/Input';
import Button from '../common/Button';
import { authService } from '../../services/authService';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import AppText from '../common/AppText';

const WithdrawalFactorModal = ({ method, onVerified, onCancel }) => {
  useInterfaceLanguage();
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const sendingRef = useRef(false);
  const sendSmsCode = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError('');
    try {
      await authService.sendWithdrawalOtp();
      Toast.show({ type: 'success', text1: ui("Code sent"), text2: ui("A verification code was sent to your phone.") });
    } catch (sendError) {
      setError(getErrorMessage(sendError, ui("Could not send the code. Please try again.")));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  useEffect(() => {
    if (method === 'sms') {
      sendSmsCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method]);

  const handleVerify = async () => {
    if (code.trim().length < 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onVerified(code.trim());
    } catch (verifyError) {
      setError(getErrorMessage(verifyError, ui("Verification failed. Please try again.")));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <AppText style={styles.title}>{ui("Security Check")}</AppText>
            <AppText style={styles.subtitle}>{ui("Two-factor authentication is required to continue this withdrawal.")}</AppText>
          </View>

          <AppText style={styles.body}>
            {method === 'totp'
              ? ui("Enter the 6-digit code from your authenticator app (e.g. Google Authenticator).")
              : ui("We sent a verification code to your phone. Enter it below to continue.")}
          </AppText>

          <Input
            value={code}
            onChangeText={(text) => {
              setCode(text.replace(/\D/g, ''));
              setError('');
            }}
            placeholder="••••••"
            keyboardType="number-pad"
            maxLength={6}
          />

          {error ? <AppText style={styles.error}>{error}</AppText> : null}

          {method === "sms" ? (
            <Button
              title={sending ? ui("Sending code…") : ui("Resend code")}
              variant="outline"
              disabled={sending}
              style={styles.resend}
              onPress={sendSmsCode}
            />
          ) : null}

          <View style={styles.actions}>
            <Button title={ui("Cancel")} variant="outline" onPress={onCancel} disabled={busy || !onCancel} style={styles.action} />
            <Button
              title={busy ? ui("Verifying…") : ui("Verify & Continue")}
              onPress={handleVerify}
              loading={busy}
              disabled={busy || code.trim().length < 6 || !onVerified}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 26, 61, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 20,
  },
  header: {
    marginBottom: 8,
  },
  title: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.md,
    lineHeight: 26,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 4,
  },
  body: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginBottom: 12,
    marginTop: 4,
  },
  error: {
    color: colors.danger,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 8,
  },
  resend: {
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  action: {
    flex: 1,
  },
});

export default WithdrawalFactorModal;
