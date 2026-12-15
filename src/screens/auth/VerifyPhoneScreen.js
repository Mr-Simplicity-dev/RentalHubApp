import { AuthContext } from '../../context/AuthContext';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import Toast from 'react-native-toast-message';
import Input from '../../components/common/Input';
import AppText from '../../components/common/AppText';
import api from '../../services/api';
import {
  PremiumButton,
  PremiumCard,
  PremiumHero,
  PremiumScreen,
} from '../../components/common/PremiumLayout';
import { authService } from '../../services/authService';
import { getErrorMessage } from '../../utils/http';

const VerifyPhoneScreen = ({ navigation }) => {
  useInterfaceLanguage();
  const {user, updateUser} = useContext(AuthContext);
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [delivery, setDelivery] = useState('');
  const [deliveryRequestedAt, setDeliveryRequestedAt] = useState(0);

  useEffect(() => {
    if (!deliveryRequestedAt) return;
    let active = true;
    let timer;
    const check = async () => {
      if (!active || Date.now() - deliveryRequestedAt >= 600000) return;
      if (AppState.currentState === 'active') {
        try {
          const { data } = await api.get('/auth/phone-otp-delivery');
          if (!active) return;
          const status = data.data.status;
          if (status === 'delivered' || status === 'failed') {
            setDelivery(status);
            return;
          }
        } catch {}
      }
      if (active) timer = setTimeout(check, 5000);
    };
    timer = setTimeout(check, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [deliveryRequestedAt]);

  const sendingOtp = useRef(false);
  const sendOtp = async () => {
    if (sendingOtp.current) return;
    sendingOtp.current = true;
    setSending(true);
    try {
      const response = await authService.sendPhoneOTP();
      if (response?.success !== true) throw new Error(response?.message || 'Could not send OTP');
      setDelivery('pending');
      setDeliveryRequestedAt(Date.now());
      Toast.show({
        type: 'info',
        text1: ui("Code requested"),
        text2: ui("Delivery may take a moment. If the code does not arrive, check the phone number in your profile before trying again."),
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Could not send OTP"),
        text2: getErrorMessage(error, 'Try again later'),
      });
    } finally {
      sendingOtp.current = false;
      setSending(false);
    }
  };

  const verifyOtp = async () => {
    if (!otp.trim()) {
      Toast.show({ type: 'error', text1: ui("Enter the OTP sent to your phone") });
      return;
    }

    setVerifying(true);
    try {
      const response = await authService.verifyPhone(otp.trim());
      if (!response?.success) throw Error(response?.message || 'Phone verification failed');
      await updateUser({...user,phone_verified:true});
      try {const latest = await authService.getCurrentUser(); if (latest?.success && latest.data) await updateUser(latest.data);} catch {}
      Toast.show({
        type: 'success',
        text1: ui("Phone verified"),
        text2: response?.message || ui("Your phone number has been verified."),
      });
      navigation.goBack();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Phone verification failed"),
        text2: getErrorMessage(error, 'Check the OTP and try again'),
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <PremiumScreen keyboardShouldPersistTaps="handled">
      <PremiumHero
        variant="account"
        eyebrow={ui("Phone security")}
        title={ui("Verify your mobile number")}
        subtitle={ui("Use a one-time code to protect bookings, calls and payment alerts on your account.")}
        icon="phone-portrait-outline"
      />

      <PremiumCard>
        <PremiumButton
          title={ui("Send OTP")}
          onPress={sendOtp}
          loading={sending}
          variant="secondary"
          icon="chatbubble-ellipses-outline"
        />

        {delivery ? <AppText accessibilityLiveRegion="polite">
          {delivery === 'delivered' ? ui('SMS delivered') : delivery === 'failed' ? ui('SMS delivery failed') : ui('SMS delivery pending')}
        </AppText> : null}
        <Input
          label={ui("OTP code")}
          value={otp}
          onChangeText={setOtp}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          placeholder={ui("Enter code")}
          icon="keypad-outline"
          containerStyle={styles.inputGap}
        />

        <PremiumButton variant="gold"
          title={ui("Verify phone")}
          onPress={verifyOtp}
          loading={verifying}
          icon="checkmark-circle-outline"
        />
      </PremiumCard>
    </PremiumScreen>
  );
};

const styles = StyleSheet.create({
  inputGap: {
    marginTop: 18,
  },
});

export default VerifyPhoneScreen;
