import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import AppText from '../common/AppText';
import AppTextInput from '../common/AppTextInput';

export default function CallParticipantPicker({ callId, searchPeople, addPerson }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [retry, setRetry] = useState(0);
  const [inviteError, setInviteError] = useState('');
  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const next = await searchPeople('call:room:eligible-participants', { callId, search: query });
        if (current) setResult({ query, ...next });
      } catch {
        if (current) setResult({ query, success: false });
      }
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [callId, query, retry, searchPeople]);

  const shown = result?.query === query ? result : null;
  return <View style={styles.picker}>
    <AppText style={styles.name}>{ui('Search eligible people by name')}</AppText>
    <AppTextInput style={styles.input} placeholder={ui('Enter a name')} placeholderTextColor="#94a3b8"
      accessibilityLabel={ui('Search eligible people by name')} autoCorrect={false} maxLength={80}
      value={query} onChangeText={text => { setQuery(text); setResult(null); }} />
    {!!inviteError && <AppText style={styles.detail} accessibilityRole="alert">{inviteError}</AppText>}
    {!shown ? <AppText style={styles.detail} accessibilityLiveRegion="polite">{ui('Looking for eligible people…')}</AppText>
      : !shown.success ? <>
        <AppText style={styles.detail}>{shown.message || ui('Could not load eligible people.')}</AppText>
        <TouchableOpacity style={styles.row} accessibilityRole="button" onPress={() => { setResult(null); setRetry(value => value + 1); }}>
          <AppText style={styles.name}>{ui('Try again')}</AppText>
        </TouchableOpacity>
      </>
      : shown.full ? <AppText style={styles.detail}>{ui('This call is full.')}</AppText>
      : !shown.people?.length ? <AppText style={styles.detail}>{ui('No eligible people match your search.')}</AppText>
      : <ScrollView style={styles.results} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {shown.people.map(person => <TouchableOpacity accessibilityRole="button" disabled={pending !== null}
        key={person.id} style={styles.row} onPress={async () => {
          setPending(person.id);
          setInviteError('');
          try { await addPerson(person.id); } catch { setInviteError(ui('Could not invite this person. Please try again.')); } finally { setPending(null); }
        }}>
        <View style={styles.person}>
          <AppText style={styles.name}>{person.name}</AppText>
          <AppText style={styles.detail}>{person.role}</AppText>
        </View>
        <AppText style={styles.name}>{pending === person.id ? ui('Inviting…') : ui('Invite')}</AppText>
      </TouchableOpacity>)}
      </ScrollView>}
  </View>;
}
const styles = StyleSheet.create({
  picker: { gap: 8, paddingTop: 12 },
  input: { borderColor: '#64748b', borderWidth: 1, borderRadius: 10, minHeight: 44, paddingHorizontal: 12, color: '#fff' },
  results: { maxHeight: 180 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 46, backgroundColor: '#1e3a5f', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 4 },
  person: { flex: 1 },
  name: { color: '#fff', fontWeight: '600' },
  detail: { color: '#cbd5e1' },
});
