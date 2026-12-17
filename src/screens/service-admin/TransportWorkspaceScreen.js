import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import api from '../../services/api';
import AppText from '../../components/common/AppText';
import AppTextInput from '../../components/common/AppTextInput';
import { PremiumButton, PremiumCard, PremiumHero, PremiumScreen } from '../../components/common/PremiumLayout';
import { colors, radius, typeScale, typography } from '../../theme';
import { getErrorMessage } from '../../utils/http';
import { AlertBanner, MainActions, PromoCard, ServiceGrid, StatusCard } from '../../components/dashboard/DashboardKit';

const workspaceEndpoint = service => service === 'fumigation' ? '/fumigation-admin/workspace' : '/transportation-admin/workspace';
const workspaceTitle = service => service === 'fumigation' ? 'Fumigation & cleaning' : 'Transport';
const changed = new Set();
const reloadAlerts = () => changed.forEach(listener => listener());
const toBadge = count => count > 99 ? '99+' : count;
const when = value => value ? new Date(value).toLocaleString() : '';
const request = async (path, params) => (await api.get(path, { params })).data.data;

function useTransportAlerts(service) {
  const endpoint = workspaceEndpoint(service);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        const next = await request(endpoint);
        if (active) { setData(next); setError(''); }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load transport alerts.'));
      }
    };
    void load();
    changed.add(load);
    const timer = setInterval(load, 30000);
    return () => { active = false; changed.delete(load); clearInterval(timer); };
  }, [endpoint]));
  return { data, error };
}

export function TransportAlertBell({ service = 'transport' }) {
  const navigation = useNavigation();
  const { data } = useTransportAlerts(service);
  const count = data?.unread ?? 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={workspaceTitle(service) + ' alerts, ' + count + ' unread'} style={styles.headerBell} onPress={() => navigation.navigate('TransportWorkspace', { view: 'alerts', service })}>
      <Icon name="notifications-outline" size={20} color={colors.white} />
      {count > 0 && <AppText style={styles.headerBadge}>{toBadge(count)}</AppText>}
    </Pressable>
  );
}

export function TransportShortcuts({ navigation, service = 'transport' }) {
  const { data } = useTransportAlerts(service);
  const count = data?.unread ?? 0;
  return (
    <View style={styles.shortcuts}>
      <Pressable accessibilityRole="button" style={styles.shortcut} onPress={() => navigation.navigate('TransportWorkspace', { view: 'messages', service })}>
        <Icon name="mail-outline" size={21} color={colors.blue} />
        <AppText style={styles.title}>{workspaceTitle(service)} messages</AppText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={workspaceTitle(service) + ' alerts, ' + count + ' unread'} style={styles.shortcut} onPress={() => navigation.navigate('TransportWorkspace', { view: 'alerts', service })}>
        <Icon name="notifications-outline" size={21} color={colors.blue} />
        <AppText style={styles.title}>{workspaceTitle(service)} alerts</AppText>
        {count > 0 && <AppText style={styles.badge}>{toBadge(count)}</AppText>}
      </Pressable>
    </View>
  );
}

function BookingContext({ id, service }) {
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    request((service === 'fumigation' ? workspaceEndpoint(service) + '/bookings/' : '/transportation-admin/bookings/') + id)
      .then(result => { if (active) setBooking(result); })
      .catch(err => { if (active) setError(getErrorMessage(err, 'Could not load the booking.')); });
    return () => { active = false; };
  }, [id, service]);
  if (error || !booking) return <AppText style={styles.meta}>{error || 'Loading booking…'}</AppText>;
  return (
    <View style={styles.reply}>
      <AppText style={styles.title}>Booking #{id} · {booking.booking_status}</AppText>
      <AppText style={styles.meta}>Customer {booking.tenant_name}</AppText>
      {service === 'fumigation' ? <AppText style={styles.meta}>Service address {booking.service_address}</AppText> : <><AppText style={styles.meta}>Pickup {booking.pickup_address}</AppText><AppText style={styles.meta}>Destination {booking.destination_address}</AppText></>}
    </View>
  );
}

function Conversation({ ticket, canEscalate, refresh, service }) {
  const [replies, setReplies] = useState(null);
  const [more, setMore] = useState(false);
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = '/support/tickets/' + ticket.id;
  const load = useCallback(async (offset = 0) => {
    try {
      const list = await request(base + '/conversation', { workspace: service, limit: 100, offset });
      setReplies(current => offset ? [...current, ...list] : list);
      setMore(list.length === 100);
    } catch (err) { setError(getErrorMessage(err, 'Could not load conversation.')); }
  }, [base, service]);
  useEffect(() => { void load(); }, [load]);
  const submit = async national => {
    setBusy(true); setError('');
    try {
      if (national) {
        await api.post(base + '/escalate-' + service + '-national', { note: note.trim() });
        setNote('');
        await refresh();
      } else {
        await api.post(base + '/reply?workspace=' + service, { message: message.trim() });
        setMessage('');
        await load();
      }
    } catch (err) { setError(getErrorMessage(err, 'Could not save the update.')); }
    finally { setBusy(false); }
  };
  return (
    <View style={styles.thread}>
      <AppText style={styles.meta}>{ticket.description}</AppText>
      {ticket.transport_national_note && <AppText style={styles.meta}>National handoff · {ticket.transport_national_note}</AppText>}
      {ticket.booking_id && <BookingContext id={ticket.booking_id} service={service} />}
      {error && <AppText style={styles.error}>{error}</AppText>}
      {!replies && !error && <AppText style={styles.meta}>Loading conversation…</AppText>}
      {replies?.map(reply => (
        <View key={reply.id} style={styles.reply}>
          <AppText style={styles.title}>{reply.author_name || 'Customer'}</AppText>
          <AppText style={styles.meta}>{when(reply.created_at)}</AppText>
          <AppText style={styles.meta}>{reply.message}</AppText>
          {reply.attachment_name && <AppText style={styles.meta}>Attachment: {reply.attachment_name}</AppText>}
        </View>
      ))}
      {more && <PremiumButton title="Load more replies" variant="secondary" onPress={() => load(replies.length)} />}
      {ticket.is_whatsapp ? <AppText style={styles.meta}>Reply from the WhatsApp support inbox.</AppText> : (
        <>
          <AppTextInput accessibilityLabel="Reply" placeholder="Write a reply" value={message} onChangeText={setMessage} multiline maxLength={5000} style={styles.input} />
          <PremiumButton title="Send reply" disabled={busy || !message.trim()} onPress={() => submit(false)} />
        </>
      )}
      {canEscalate && !ticket.transport_national_escalated_at && !['resolved', 'closed'].includes(ticket.status) && (
        <>
          <AppTextInput accessibilityLabel="Reason for national handoff" placeholder="Reason for national handoff" value={note} onChangeText={setNote} maxLength={1000} style={styles.input} />
          <PremiumButton title="Escalate to national" variant="secondary" disabled={busy || !note.trim()} onPress={() => submit(true)} />
        </>
      )}
    </View>
  );
}

export default function TransportWorkspaceScreen({ route }) {
  const service = route?.params?.service === 'fumigation' ? 'fumigation' : 'transport';
  const endpoint = workspaceEndpoint(service);
  const alerts = useTransportAlerts(service);
  const [view, setView] = useState(route?.params?.view === 'alerts' ? 'alerts' : 'messages');
  const [messages, setMessages] = useState(null);
  const [selected, setSelected] = useState(null);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      setMessages(await request(endpoint, { view: 'messages' }));
      setError('');
    } catch (err) { setError(getErrorMessage(err, 'Could not load transport messages.')); }
  }, [endpoint]);
  useEffect(() => { if (view === 'messages') void refresh(); }, [view, refresh]);
  const openAlert = async alert => {
    try {
      await api.post(endpoint + '/alerts/read', { key: alert.key });
      reloadAlerts();
      setError('');
      if (alert.ticket_id) { setView('messages'); setSelected(alert.ticket_id); }
      else { setBooking(alert.booking_id); }
    } catch (err) { setError(getErrorMessage(err, 'Could not open the alert.')); }
  };
  return (
    <PremiumScreen>
      <PremiumHero eyebrow={workspaceTitle(service).toUpperCase()} title={workspaceTitle(service) + (view === 'alerts' ? ' alerts' : ' messages')} icon={view === 'alerts' ? 'notifications-outline' : 'mail-outline'} />

      <StatusCard
        name={workspaceTitle(service).toUpperCase()}
        meta={view === 'alerts' ? 'Alerts' : 'Messages'}
        leftLabel="Unread alerts"
        leftValue={String(alerts.data?.unread ?? 0)}
        rightLabel="Conversations"
        rightValue={String(messages?.tickets?.length ?? 0)}
        footer={view === 'alerts' ? 'Showing team alerts' : 'Showing customer conversations'}
        onPress={() => setView('alerts')}
      />
      <MainActions actions={[
        { label: 'Messages', icon: 'mail-outline', color: colors.blue, badge: messages?.tickets?.length ? String(messages.tickets.length) : undefined, onPress: () => setView('messages') },
        { label: 'Alerts', icon: 'notifications-outline', color: colors.success, badge: alerts.data?.unread ? String(toBadge(alerts.data.unread)) : undefined, onPress: () => setView('alerts') },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.blue, onPress: refresh },
        { label: 'Reload', icon: 'sync-outline', color: colors.success, onPress: reloadAlerts },
      ]} />
      <AlertBanner
        title={alerts.data?.unread ? `${alerts.data.unread} unread alert(s)` : 'No unread alerts'}
        icon="notifications-outline"
        onPress={() => setView(alerts.data?.unread ? 'alerts' : 'messages')}
      />
      <ServiceGrid services={[
        { label: 'Messages', icon: 'mail-outline', badge: messages?.tickets?.length ? String(messages.tickets.length) : undefined, onPress: () => setView('messages') },
        { label: 'Alerts', icon: 'notifications-outline', badge: alerts.data?.unread ? String(toBadge(alerts.data.unread)) : undefined, onPress: () => setView('alerts') },
        { label: 'Refresh', icon: 'refresh-outline', onPress: refresh },
        { label: 'Reload alerts', icon: 'sync-outline', onPress: reloadAlerts },
      ]} />
      <PromoCard title={`${workspaceTitle(service)} workspace`} subtitle="Reply to customers and act on team alerts." actionLabel="Messages" onPress={() => setView('messages')} />
      <View style={styles.shortcuts}>
        <PremiumButton title="Messages" icon="mail-outline" variant="secondary" onPress={() => setView('messages')} />
        <PremiumButton title="Alerts" icon="notifications-outline" variant="secondary" onPress={() => setView('alerts')} />
      </View>
      {(error || (view === 'alerts' && alerts.error)) && <AppText style={styles.error}>{error || alerts.error}</AppText>}
      {view === 'messages' && !messages && !error && <AppText style={styles.meta}>Loading transport messages…</AppText>}
      {view === 'messages' && messages?.tickets.length === 0 && <AppText style={styles.meta}>No transport conversations in your queue.</AppText>}
      {view === 'messages' && messages?.tickets.map(ticket => (
        <PremiumCard key={ticket.id}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected === ticket.id }} onPress={() => setSelected(current => current === ticket.id ? null : ticket.id)} style={styles.entry}>
            <AppText style={styles.title}>{ticket.subject}</AppText>
            <AppText style={styles.meta}>{ticket.customer_name || 'Customer'} · {ticket.booking_id ? 'Booking #' + ticket.booking_id : 'Support ticket #' + ticket.id}</AppText>
          </Pressable>
          {selected === ticket.id && <Conversation ticket={ticket} canEscalate={messages.can_escalate} refresh={refresh} service={service} />}
        </PremiumCard>
      ))}
      {view === 'alerts' && !alerts.data && !alerts.error && <AppText style={styles.meta}>Loading transport alerts…</AppText>}
      {view === 'alerts' && alerts.data?.alerts.length === 0 && <AppText style={styles.meta}>No transport alerts for your team.</AppText>}
      {view === 'alerts' && alerts.data?.alerts.map(alert => (
        <PremiumCard key={alert.key}>
          <Pressable accessibilityRole="button" onPress={() => openAlert(alert)} style={styles.entry}>
            <AppText style={styles.title}>{alert.title}{!alert.is_read ? ' · Unread' : ''}</AppText>
            <AppText style={styles.meta}>{alert.ticket_id ? 'Ticket #' + alert.ticket_id : 'Booking #' + alert.booking_id} · {when(alert.at)}</AppText>
          </Pressable>
          {booking && alert.booking_id === booking && !alert.ticket_id && <BookingContext id={booking} service={service} />}
        </PremiumCard>
      ))}
    </PremiumScreen>
  );
}

const styles = StyleSheet.create({
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shortcut: { minHeight: 56, flex: 1, minWidth: 125, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, padding: 12, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, backgroundColor: colors.white },
  headerBell: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navySoft },
  headerBadge: { position: 'absolute', right: -3, top: -4, color: colors.white, fontSize: 10, borderRadius: 10, backgroundColor: colors.danger, paddingHorizontal: 4 },
  badge: { color: colors.white, fontSize: typeScale.xs, borderRadius: 10, backgroundColor: colors.danger, paddingHorizontal: 6 },
  title: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.sm },
  meta: { color: colors.text, fontSize: typeScale.xs },
  entry: { minHeight: 44, gap: 3, justifyContent: 'center' },
  thread: { marginTop: 10, gap: 8 },
  reply: { padding: 10, gap: 4, backgroundColor: colors.surface, borderRadius: radius.md },
  input: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 10 },
  error: { color: colors.danger, fontSize: typeScale.sm },
});
