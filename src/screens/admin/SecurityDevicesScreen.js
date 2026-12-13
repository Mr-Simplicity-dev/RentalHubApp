import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import TextInput from '../../components/common/AppTextInput';
import AppText from '../../components/common/AppText';
import { PremiumButton, PremiumCard, PremiumHero, PremiumScreen } from '../../components/common/PremiumLayout';
import { superAdminService } from '../../services/superAdminService';
import { getErrorMessage } from '../../utils/http';
import { colors, typeScale, typography, radius } from '../../theme';

const emptyPage = { records: [], next_offset: null, term: '' };
const formatWhen = value => value ? new Date(value).toLocaleString('en-NG', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos',
}) : 'Unknown date';

const describeStatus = record => {
  if (record.kind === 'fingerprint') return 'Linked account';
  if (record.kind === 'app') return record.active ? 'Registered' : 'Disabled';
  if (record.revoked_at) return 'Signed out';
  if (record.parked_at) return 'Parked';
  return record.active ? 'Active session' : 'Expired session';
};

function DeviceHistory({ deviceKey, refresh }) {
  const [page, setPage] = useState(emptyPage);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (offset = 0) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await superAdminService.getSecurityDevices({ view: 'history', key: deviceKey, offset });
      setPage(current => ({ ...data, records: offset ? [...current.records, ...data.records] : data.records }));
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load this device’s history.'));
    } finally { setLoading(false); }
  }, [deviceKey]);
  useEffect(() => { void load(); }, [load]);

  const act = record => {
    const browser = record.kind === 'browser';
    Alert.alert(browser ? 'Sign out this browser session?' : 'Remove this registration and stop its push alerts?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: browser ? 'Sign out' : 'Remove', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          if (browser) await superAdminService.revokeSecuritySession(record.id);
          else await superAdminService.removeSecurityDevice(record.id);
          Toast.show({ type: 'success', text1: browser ? 'Browser session signed out.' : 'App registration removed.' });
          await Promise.all([load(), refresh()]);
        } catch (requestError) {
          Toast.show({ type: 'error', text1: getErrorMessage(requestError, 'The action could not be completed.') });
        } finally { setBusy(false); }
      } },
    ]);
  };

  return (
    <View style={styles.history}>
      <AppText accessibilityRole="header" style={styles.title}>Device history</AppText>
      {loading && <AppText accessibilityLiveRegion="polite" style={styles.meta}>Loading history…</AppText>}
      {error && <AppText accessibilityLiveRegion="polite" style={styles.error}>{error}</AppText>}
      {error && <PremiumButton title="Retry" variant="secondary" onPress={() => load()} />}
      {!loading && !error && !page.records.length && <AppText style={styles.meta}>No records found.</AppText>}
      {page.records.map(record => (
        <View key={record.kind + ':' + record.id} style={styles.record}>
          <AppText style={styles.title}>{record.user_name || 'Unknown user'}</AppText>
          <AppText style={styles.meta}>{record.email}</AppText>
          <AppText style={styles.meta}>{record.device_label} · {describeStatus(record)}</AppText>
          <AppText style={styles.meta}>First seen {formatWhen(record.first_seen)}</AppText>
          <AppText style={styles.meta}>Last seen {formatWhen(record.last_seen)}</AppText>
          {record.revoked_at && <AppText style={styles.meta}>Signed out {formatWhen(record.revoked_at)}</AppText>}
          <AppText style={styles.meta}>IP address {record.ip_address || 'Not recorded'}</AppText>
          {((record.kind === 'browser' && record.active) || record.kind === 'app') && (
            <PremiumButton title={record.kind === 'browser' ? 'Sign out session' : 'Remove registration'} variant="secondary" onPress={() => act(record)} disabled={busy || loading} />
          )}
        </View>
      ))}
      {page.next_offset != null && <PremiumButton title="Load older records" variant="secondary" disabled={loading} onPress={() => load(page.next_offset)} />}
    </View>
  );
}

export default function SecurityDevicesScreen() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(emptyPage);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (term = '', offset = 0) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await superAdminService.getSecurityDevices({ view: 'devices', q: term.trim(), offset });
      setPage(current => ({ ...data, term, records: offset ? [...current.records, ...data.records] : data.records }));
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load security devices.'));
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const search = () => { setSelected(null); void load(query); };
  return (
    <PremiumScreen>
      <PremiumHero eyebrow="Trust & Safety" title="Security Devices" subtitle="Newest activity first. Open a device to review its records. Times use Nigeria time." icon="shield-checkmark-outline" />
      <PremiumCard>
        <TextInput accessibilityLabel="Search security devices" style={styles.input} value={query} onChangeText={setQuery} placeholder="Name, email, IP, device or date" maxLength={120} returnKeyType="search" onSubmitEditing={() => !loading && search()} />
        <View style={styles.actions}>
          <PremiumButton title="Search" icon="search-outline" loading={loading} disabled={loading} onPress={search} style={styles.action} />
          <PremiumButton title="Refresh" variant="secondary" disabled={loading} onPress={() => load(page.term)} style={styles.action} />
        </View>
      </PremiumCard>
      {error && <AppText accessibilityLiveRegion="polite" style={styles.error}>{error}</AppText>}
      {!loading && !error && !page.records.length && <AppText style={styles.meta}>No devices found. Try a different name, IP address or date.</AppText>}
      {page.records.map(record => (
        <PremiumCard key={record.device_key}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected === record.device_key }} onPress={() => setSelected(current => current === record.device_key ? null : record.device_key)} style={styles.device}>
            <View style={styles.copy}>
              <AppText style={styles.title}>{record.device_label}</AppText>
              <AppText style={styles.meta}>{record.user_name} · {record.record_count} record(s)</AppText>
              <AppText style={styles.meta}>{formatWhen(record.latest_activity)}</AppText>
            </View>
            <Icon name={selected === record.device_key ? 'chevron-up' : 'chevron-down'} size={20} color={colors.blue} />
          </Pressable>
          {selected === record.device_key && <DeviceHistory deviceKey={record.device_key} refresh={() => load(page.term)} />}
        </PremiumCard>
      ))}
      {page.next_offset != null && <PremiumButton title="Load more devices" variant="secondary" disabled={loading} onPress={() => load(page.term, page.next_offset)} />}
    </PremiumScreen>
  );
}

const styles = StyleSheet.create({
  input: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  action: { flex: 1 },
  device: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.sm },
  meta: { color: colors.text, fontSize: typeScale.xs, marginTop: 4 },
  error: { color: colors.danger, marginVertical: 8 },
  history: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 12, paddingTop: 12 },
  record: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 10, gap: 3 },
});
