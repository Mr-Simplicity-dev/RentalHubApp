import { AuthContext } from '../../context/AuthContext';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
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

  const sendingOtp = useRef(false);
  const sendOtp = async () => {
    if (sendingOtp.current) return;
    sendingOtp.current = true;
    setSending(true);
    try {
      const response = await authService.sendPhoneOTP();
      if (response?.success !== true) throw new Error(response?.message || 'Could not send OTP');
      setDelivery(ui('Waiting for SMS delivery confirmation.'));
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

  const checkDelivery = async () => {
    try {
      const { data } = await api.get('/auth/phone-otp-delivery');
      setDelivery(data.data.status === 'delivered' ? ui('The SMS provider confirmed delivery.')
        : data.data.status === 'failed' ? ui('The SMS provider could not deliver the code.')
        : ui('Delivery has not been confirmed yet.'));
    } catch { setDelivery(ui('Could not check delivery right now.')); }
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
    <PremiumScreen>
      <PremiumHero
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

        {delivery ? <>
          <AppText accessibilityLiveRegion="polite">{delivery}</AppText>
          <PremiumButton title={ui('Check delivery')} onPress={checkDelivery} variant="secondary" />
        </> : null}
        <Input
          label={ui("OTP code")}
          value={otp}
          onChangeText={setOtp}
          keyboardType="number-pad"
          placeholder={ui("Enter code")}
          icon="keypad-outline"
          containerStyle={styles.inputGap}
        />

        <PremiumButton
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
