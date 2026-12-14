import React, { useState } from 'react';
import { View } from 'react-native';
import api from '../../services/api';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import { getErrorMessage } from '../../utils/http';
import AppText from '../common/AppText';
import Input from '../common/Input';
import Button from '../common/Button';

export default function ChangePhoneNumber({ onChanged }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reset = () => { setOpen(false); setPhone(''); setCode(''); setChallenge(null); setMessage(''); };
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.post('/users/profile/phone-change/' + (challenge ? 'verify' : 'start'),
        challenge ? { challengeId: challenge.challengeId, otp: code } : { newPhone: phone });
      if (data.data.step === 'complete') {
        await onChanged(data.data.user);
        reset();
        return;
      }
      setChallenge(data.data);
      setCode('');
    } catch (error) {
      setMessage(getErrorMessage(error, 'Could not change the phone number. Please try again.'));
    } finally { setBusy(false); }
  };
  if (!open) return <Button title={ui('Change phone number')} variant="secondary" onPress={() => setOpen(true)} />;
  return (
    <View style={{ gap: 8 }}>
      <AppText>{challenge
        ? (challenge.step === 'old' ? ui('Enter the code for your current number.') : ui('Enter the code for your new number.')) + ' ' + challenge.phoneHint
        : ui('We’ll verify your current number first, then your new number. If you cannot use your current number, contact Support for office recovery.')}</AppText>
      {challenge
        ? <Input label={ui('Six-digit code')} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" value={code} onChangeText={value => setCode(value.replace(/\D/g, ''))} />
        : <Input label={ui('New phone number')} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />}
      {message ? <AppText accessibilityRole="alert">{message}</AppText> : null}
      <Button title={challenge ? ui('Verify code') : ui('Request code')} loading={busy} onPress={submit}
        disabled={challenge ? code.length !== 6 : !phone.trim()} />
      <Button title={ui('Cancel')} variant="secondary" disabled={busy} onPress={reset} />
    </View>
  );
}
