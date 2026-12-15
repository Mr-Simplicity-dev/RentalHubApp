import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useRef, useState } from 'react';
import {StyleSheet} from 'react-native';
import Toast from 'react-native-toast-message';
import Input from '../../components/common/Input';
import {
  PremiumButton,
  PremiumCard,
  PremiumHero,
  PremiumScreen,
} from '../../components/common/PremiumLayout';
import { authService } from '../../services/authService';
import { AuthContext } from '../../context/AuthContext';
import { getErrorMessage } from '../../utils/http';
import { colors, typography, typeScale } from '../../theme';

import AppText from '../../components/common/AppText';
const recovery = require('../../i18n/registrationRecoveryCopy.cjs');
const VerifyEmailScreen = ({ navigation, route }) => {
  const language = useInterfaceLanguage();
  const copy = recovery[language] || recovery.en;
  const { establishSession, updateUser, user } = useContext(AuthContext);
  const handledToken = useRef(null);
  const [token, setToken] = useState(route?.params?.token || '');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(route?.params?.email || user?.email || '');
  const [sending, setSending] = useState(false);
  const resendEmail = async () => {
    if (sending || !email.trim()) return;
    setSending(true);
    try { await authService.resendVerificationEmail(email.trim()); setMessage(copy.email_sent); }
    catch (error) { setMessage(getErrorMessage(error, copy.email_send_failed)); }
    finally { setSending(false); }
  };

  const verifyEmail = async (nextToken = token) => {
    if (!nextToken) {
      Toast.show({ type: 'error', text1: ui("Verification token is required") });
      return;
    }

    setLoading(true);
    try {
      const response = await authService.verifyEmail(nextToken);
      if (!response.success) throw new Error(response.message || 'Could not verify email');
      const session = response.data || response;
      if (session.token && session.user) await establishSession(session);
      else if (user) {await updateUser({...user,email_verified:true}); try {const latest = await authService.getCurrentUser(); if (latest?.success && latest.data) await updateUser(latest.data);} catch {}}
      setMessage(response?.message || 'Email verified successfully.');
      Toast.show({ type: 'success', text1: ui("Email verified") });
    } catch (error) {
      setMessage(getErrorMessage(error, 'Could not verify email'));
      Toast.show({
        type: 'error',
        text1: ui("Email verification failed"),
        text2: getErrorMessage(error, 'Could not verify email'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (route?.params?.token && handledToken.current !== route.params.token) {
      handledToken.current = route.params.token;
      verifyEmail(route.params.token);
    }
  }, [route?.params?.token]);

  return (
    <PremiumScreen keyboardShouldPersistTaps="handled">
      <PremiumHero
        variant="account"
        eyebrow={ui("Email security")}
        title={ui("Verify your email")}
        subtitle={ui("Confirm your email to unlock safer payments, applications and account recovery.")}
        icon="mail-open-outline"
      />

      <PremiumCard>
        <Input label={ui('Email address')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <PremiumButton variant="gold" title={copy.email_send} onPress={resendEmail} loading={sending} disabled={!email.trim() || loading} icon="mail-outline" />
        <Input
          label={ui("Email verification token")}
          value={token}
          onChangeText={setToken}
          autoCapitalize="none"
          placeholder={ui("Paste token")}
          icon="ticket-outline"
        />

        {message ? <AppText style={styles.message}>{message}</AppText> : null}

        <PremiumButton variant="gold"
          title={ui("Verify email")}
          onPress={() => verifyEmail()}
          loading={loading}
          icon="shield-checkmark-outline"
        />
        {navigation.canGoBack() ? (
          <PremiumButton
            title={ui("Done")}
            variant="secondary"
            onPress={() => navigation.goBack()}
            icon="arrow-back-outline"
            style={styles.marginTop}
          />
        ) : null}
      </PremiumCard>
    </PremiumScreen>
  );
};

const styles = StyleSheet.create({
  message: {
    color: colors.text,
    fontFamily: typography.medium,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginBottom: 14,
  },
  marginTop: {
    marginTop: 10,
  },
});

export default VerifyEmailScreen;
