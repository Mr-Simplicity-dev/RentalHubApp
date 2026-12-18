import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import api from '../../services/api';
import AppText from '../../components/common/AppText';
import AppTextInput from '../../components/common/AppTextInput';
import { PremiumButton, PremiumCard, PremiumScreen } from '../../components/common/PremiumLayout';
import { colors, radius, typeScale, typography } from '../../theme';
import { getErrorMessage } from '../../utils/http';
import { AlertBanner, MainActions, ServiceGrid, StatusCard } from '../../components/dashboard/DashboardKit';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { AuthContext } from '../../context/AuthContext';
import { DashboardSearchBar, DashboardSearchProvider, DashboardSearchRegistrar } from '../../components/dashboard/DashboardSearch';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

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

export function TransportShortcuts() {
  // Was an empty (invalid) return; shortcuts now live in the workspace
  // screen itself. Kept as a no-op export for any existing import.
  return null;
}

// Unread conversations only. The Messages badge must never show the total
// ticket count; if the backend gives no unread signal, show no badge
// rather than a misleading total.
const unreadTicketCount = (messages) => {
  if (!messages) return 0;
  const topLevel = [messages.unread_messages, messages.unread_count, messages.unread]
    .find((value) => value !== undefined && value !== null);
  if (topLevel !== undefined) {
    const count = Number(topLevel);
    return Number.isFinite(count) ? Math.max(0, count) : 0;
  }
  if (!Array.isArray(messages.tickets)) return 0;
  return messages.tickets.reduce((sum, ticket) => {
    const perTicket = Number(ticket?.unread_count ?? ticket?.unread_messages ?? NaN);
    if (Number.isFinite(perTicket)) return sum + Math.max(0, perTicket);
    if (ticket?.is_read === false || ticket?.unread === true || ticket?.has_unread === true) return sum + 1;
    return sum;
  }, 0);
};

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

export default function TransportWorkspaceScreen({ navigation, route }) {
  const { user } = useContext(AuthContext) || {};
  useAdminNotificationHeader(navigation);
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
  // This workspace is registered in several roots and not every root
  // registers every destination below, so each entrance follows the
  // registered routes instead of showing a dead item.
  const routeNames = navigation.getState?.()?.routeNames || [];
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
    <DashboardSearchProvider>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy script),
          search under the panel scoped to THIS workspace only (this
          service's messages/alerts), status card, 4 round blue/green
          main actions, conditional unread-alert banner with green GO,
          one white grouped grid, then the existing conversations/alerts
          list last. Bell/avatar stay in the header; no headset is
          added for staff. Messages/Alerts/Refresh/Reload alerts are
          the main actions and the list below is the activity. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{workspaceTitle(service).toUpperCase()}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(user?.full_name || workspaceTitle(service)).toUpperCase()}
        meta={view === 'alerts' ? 'Alerts' : 'Messages'}
        leftLabel="Unread alerts"
        leftValue={alerts.data ? String(alerts.data.unread ?? 0) : '—'}
        rightLabel="Conversations"
        rightValue={messages ? String(messages.tickets?.length ?? 0) : '—'}
        footer={view === 'alerts' ? 'Showing team alerts' : 'Showing customer conversations'}
        searchOnPress={() => setView('alerts')}
        onRightSearchPress={() => setView('messages')}
      />
      <MainActions actions={[
        { label: 'Messages', icon: 'mail-outline', color: colors.blue, destination: 'workspace:messages', selected: view === 'messages', badge: unreadTicketCount(messages) ? String(toBadge(unreadTicketCount(messages))) : undefined, onPress: () => setView('messages') },
        { label: 'Alerts', icon: 'notifications-outline', color: colors.success, destination: 'workspace:alerts', selected: view === 'alerts', badge: alerts.data?.unread ? String(toBadge(alerts.data.unread)) : undefined, onPress: () => setView('alerts') },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.blue, destination: 'workspace:refresh', onPress: refresh },
        { label: 'Reload alerts', aliases: ['Reload'], icon: 'sync-outline', color: colors.success, destination: 'workspace:reload-alerts', onPress: reloadAlerts },
      ]} />
      {view !== 'alerts' && Number(alerts.data?.unread) > 0 ? (
        <AlertBanner
          title={`Unread alerts: ${alerts.data.unread}`}
          destination="workspace:alerts"
          onPress={() => setView('alerts')}
        />
      ) : null}
      <ServiceGrid services={[
        ...(routeNames.includes('ServiceBookings') ? [{ label: 'Service Bookings', aliases: ['Bookings'], icon: 'calendar-outline', destination: 'ServiceBookings', onPress: () => navigation.navigate('ServiceBookings') }] : []),
        ...(routeNames.includes('FumigationCompliance') ? [{ label: 'Safety Compliance', icon: 'shield-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') }] : []),
        ...(routeNames.includes('SupportTickets') ? [{ label: 'Support Tickets', icon: 'chatbox-ellipses-outline', destination: 'SupportTickets', onPress: () => navigation.navigate('SupportTickets') }] : []),
        ...(routeNames.includes('InternalLawyerDirectory') ? [{ label: 'Lawyer Directory', icon: 'briefcase-outline', destination: 'InternalLawyerDirectory', onPress: () => navigation.navigate('InternalLawyerDirectory') }] : []),
        ...(routeNames.includes('PropertyList') ? [{ label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') }] : []),
        ...(routeNames.includes('LocationInfo') ? [{ label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') }] : []),
        ...(routeNames.includes('AdminPool') ? [{ label: 'Admin Pool', icon: 'people-outline', destination: 'AdminPool', onPress: () => navigation.navigate('AdminPool') }] : []),
        ...(routeNames.includes('ActivityFeed') ? [{ label: 'Activity Feed', icon: 'reader-outline', destination: 'ActivityFeed', onPress: () => navigation.navigate('ActivityFeed') }] : []),
      ]} />
      {/* Conversation/alert cards are findable in this workspace's search
          from either view; tapping a result opens that card. */}
      {messages?.tickets.map(ticket => (
        <DashboardSearchRegistrar key={`search-ticket-${ticket.id}`} item={{ id: `ticket-${ticket.id}`, label: ticket.subject, subLabels: [ticket.customer_name || 'Customer'], icon: 'mail-outline', destination: `ticket-${ticket.id}`, onPress: () => { setView('messages'); setSelected(ticket.id); } }} />
      ))}
      {alerts.data?.alerts.map(alert => (
        <DashboardSearchRegistrar key={`search-alert-${alert.key}`} item={{ id: `alert-${alert.key}`, label: alert.title, icon: 'notifications-outline', destination: `alert-${alert.key}`, onPress: () => openAlert(alert) }} />
      ))}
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
    </DashboardSearchProvider>
    </PremiumScreen>
  );
}

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
  headerBell: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navySoft },
  headerBadge: { position: 'absolute', right: -3, top: -4, color: colors.white, fontSize: 10, borderRadius: 10, backgroundColor: colors.danger, paddingHorizontal: 4 },
  title: { color: colors.ink, fontFamily: typography.semibold, fontSize: typeScale.sm },
  meta: { color: colors.text, fontSize: typeScale.xs },
  entry: { minHeight: 44, gap: 3, justifyContent: 'center' },
  thread: { marginTop: 10, gap: 8 },
  reply: { padding: 10, gap: 4, backgroundColor: colors.surface, borderRadius: radius.md },
  input: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 10 },
  error: { color: colors.danger, fontSize: typeScale.sm },
});
