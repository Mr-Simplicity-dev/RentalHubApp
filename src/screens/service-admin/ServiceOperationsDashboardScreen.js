import React, { useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import { serviceAdminService } from '../../services/serviceAdminService';
import { supportService } from '../../services/supportService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors, radius, typography } from '../../theme';
import {
  AlertBanner,
  DashboardScreen,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import AppText from '../../components/common/AppText';
import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';
import NationalSupportReports from '../../components/dashboard/NationalSupportReports';

const money = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const getRoleProfile = (role = '') => {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized.includes('transportation')) {
    return {
      family: 'transportation',
      title: normalized.includes('super')
        ? "Transport command centre"
        : normalized.includes('zonal')
          ? "Zonal transport operations"
          : normalized.includes('state')
            ? "State transport operations"
            : "Transportation desk",
      eyebrow: "TRANSPORT OPERATIONS",
      icon: 'car-outline',
      bookingsType: normalized.includes('state') || normalized.includes('zonal')
        ? 'transportation_state'
        : normalized.includes('super')
          ? 'transportation_super'
          : 'transportation',
    };
  }
  if (normalized.includes('fumigation')) {
    return {
      family: 'fumigation',
      title: normalized.includes('super')
        ? "Fumigation command centre"
        : normalized.includes('zonal')
          ? "Zonal fumigation operations"
          : normalized.includes('state')
            ? "State service operations"
            : "Fumigation & cleaning desk",
      eyebrow: "FUMIGATION & CLEANING",
      icon: 'sparkles-outline',
      bookingsType: 'fumigation',
    };
  }
  return {
    family: 'support',
    title: normalized.includes('super')
      ? "Support command centre"
      : normalized.includes('zonal')
        ? "Zonal support desk"
        : normalized.includes('state')
          ? "State support desk"
          : "Support desk",
    eyebrow: "CUSTOMER SUPPORT",
    icon: 'headset-outline',
  };
};

const ServiceOperationsDashboardScreen = ({ navigation }) => {
  const interfaceLanguage = 'en';
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext);
  const profile = useMemo(() => getRoleProfile(user?.user_type), [user?.user_type, interfaceLanguage]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const supportDashboard = profile.family === 'support';
  const operations = ['transportation','fumigation'].includes(profile.family);
  const service = profile.family === 'fumigation' ? 'fumigation' : 'transport';
  useAdminNotificationHeader(navigation, { transport: operations, service });

  useLayoutEffect(() => {
    if (supportDashboard) navigation.setOptions({ title: "Customer Support" });
  }, [navigation, supportDashboard]);

  const loadOverview = async () => {
    setLoading(true);
    try {
      let response = null;
      if (profile.family === 'transportation') {
        if (profile.bookingsType === 'transportation_state') {
          response = await serviceAdminService.getTransportationStateDashboard();
        } else if (profile.bookingsType === 'transportation_super') {
          response = await serviceAdminService.getTransportationSuperDashboard();
        } else {
          response = await serviceAdminService.getTransportationDashboard();
        }
        setOverview(pickObject(response, ['data']) || {});
      } else if (profile.family === 'fumigation') {
        response = await serviceAdminService.getFumigationStats();
        setOverview(pickObject(response, ['data', 'stats']) || {});
      } else {
        response = await supportService.getDashboard();
        setOverview(pickObject(response, ['dashboard', 'data']));
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Dashboard unavailable",
        text2: getErrorMessage(error, 'Could not load service dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [profile.family, profile.bookingsType]);

  const stats =
    overview?.overview ||
    overview?.statistics ||
    overview?.national_statistics ||
    overview?.stats ||
    overview ||
    {};
  const isSuperSupport = ['super_admin', 'super_support_admin'].includes(user?.user_type);
  const openTickets = stats.open_tickets ?? stats.openTickets;
  const inProgressTickets = stats.in_progress_tickets;
  const resolvedTickets = stats.closed_tickets ?? stats.closedTickets;
  const ticketCounts = [openTickets, inProgressTickets, resolvedTickets];
  const totalTickets = stats.total_tickets ?? (ticketCounts.every(count => count != null)
    ? ticketCounts.reduce((total, count) => total + Number(count), 0) : '—');
  const poolAdmins = stats.pool_admins ?? stats.total_admins;
  const responseHours = stats.avg_response_hours ?? stats.avgResponseTime;

  const cards = supportDashboard
    ? [
        { label: "Total tickets", value: totalTickets, icon: 'ticket-outline', color: colors.blue },
        { label: "Open", value: openTickets ?? '—', icon: 'chatbox-outline', color: colors.blue },
        { label: "In progress", value: inProgressTickets ?? '—', icon: 'time-outline', color: colors.blue },
        { label: "Resolved", value: resolvedTickets ?? '—', icon: 'checkmark-circle-outline', color: colors.success },
        { label: "Escalated", value: stats.escalated_tickets ?? stats.escalatedTickets ?? '—', icon: 'alert-circle-outline', color: colors.blue },
        ...(poolAdmins != null ? [{ label: "Support staff", value: poolAdmins, icon: 'people-outline', color: colors.navy }] : []),
        { label: "Average response (hours)", value: responseHours ?? '—', icon: 'speedometer-outline', color: colors.blue },
      ]
    : [
        { label: "Bookings", value: stats.total_bookings ?? stats.totalBookings ?? '—', icon: 'calendar-outline', color: colors.blue },
        { label: "Pending", value: stats.pending_bookings ?? stats.pendingBookings ?? '—', icon: 'time-outline', color: colors.blue },
        { label: "Completed", value: stats.completed_bookings ?? stats.completedBookings ?? '—', icon: 'checkmark-circle-outline', color: colors.success },
        { id: 'revenue', label: "Revenue", value: money(stats.total_revenue ?? stats.totalRevenue), icon: 'cash-outline', color: colors.success },
      ];

  const pendingBookings = stats.pending_bookings ?? stats.pendingBookings;
  const openBookings = (statusFilter) => navigation.navigate(
    'ServiceBookings',
    statusFilter ? { type: profile.bookingsType, statusFilter } : { type: profile.bookingsType },
  );

  // Logout / Exit admin lived in the AdminAccountActions pills; the pills
  // duplicated Profile/Staff ID/Settings, so those items moved into the
  // one grouped grid below and this confirm (same words) moved with them.
  const confirmSessionAction = () => {
    if (isImpersonating) {
      Alert.alert(
        "Exit impersonation",
        "Return to your original super-admin dashboard?",
        [
          { text: "Cancel", style: 'cancel' },
          {
            text: "Exit admin",
            onPress: () => {
              exitImpersonation().catch((error) => {
                Alert.alert(
                  "Could not exit impersonation",
                  error?.message || "Please sign out and sign in again."
                );
              });
            },
          },
        ]
      );
      return;
    }

    Alert.alert("Logout", "Do you want to sign out of this admin session?", [
      { text: "Cancel", style: 'cancel' },
      { text: "Logout", style: 'destructive', onPress: logout },
    ]);
  };

  const sessionGridItem = {
    label: isImpersonating ? "Exit admin" : "Logout",
    icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline',
    destination: 'session-action',
    onPress: confirmSessionAction,
  };
  const staffIdGridItem = user?.user_type !== 'super_admin'
    ? [{ label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') }]
    : [];
  // AdminPropertyRequests is only registered in ServiceAdminRoot for
  // canReviewPropertyRequests roles, so its entrance follows the
  // registered routes instead of showing a dead item to the rest.
  const propertyRequestGridItem = (navigation.getState?.()?.routeNames || []).includes('AdminPropertyRequests')
    ? [{ label: 'Property Requests', icon: 'document-text-outline', destination: 'AdminPropertyRequests', onPress: () => navigation.navigate('AdminPropertyRequests') }]
    : [];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadOverview} showSearch={false}
      keyboardShouldPersistTaps={supportDashboard && isSuperSupport ? 'handled' : undefined}
      searchItems={cards.map((card) => ({
        // Metric-card labels stay findable in this dashboard's search and
        // open the same details as before, without the old stacked
        // metric-card section duplicating the status card.
        id: `card-${card.label}`,
        label: card.label,
        icon: card.icon,
        destination: supportDashboard
          ? 'SupportTickets'
          : card.label === 'Pending'
            ? `ServiceBookings:${profile.bookingsType}:pending`
            : card.label === 'Completed'
              ? `ServiceBookings:${profile.bookingsType}:completed`
              : `ServiceBookings:${profile.bookingsType}`,
        onPress: supportDashboard
          ? () => navigation.navigate('SupportTickets')
          : () => openBookings(
              card.label === 'Pending' ? 'pending' : card.label === 'Completed' ? 'completed' : undefined,
            ),
      }))}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy script),
          search under the panel scoped to THIS dashboard only — fumigation
          searches fumigation items, transportation only transportation,
          support only support — status card, 4 round blue/green main
          actions, conditional alert with green GO, ONE white grouped
          grid with every existing item (first 8, More +8). Bell/avatar
          stay in the header; no headset is added for staff. Zonal
          transportation/fumigation admins land here too (role profile
          above), so this is also their dashboard. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{profile.eyebrow}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(user?.full_name || profile.title).toUpperCase()}
        meta={profile.title}
        leftLabel={supportDashboard ? 'Total tickets' : 'Bookings'}
        leftValue={String(supportDashboard ? totalTickets : (stats.total_bookings ?? stats.totalBookings ?? '—'))}
        rightLabel={supportDashboard ? 'Open tickets' : 'Pending'}
        rightValue={String(supportDashboard ? (openTickets ?? '—') : (pendingBookings ?? '—'))}
        footer={supportDashboard ? `Resolved: ${resolvedTickets ?? '—'} · In progress: ${inProgressTickets ?? '—'}` : `Completed: ${stats.completed_bookings ?? stats.completedBookings ?? '—'} · Revenue: ${money(stats.total_revenue ?? stats.totalRevenue)}`}
        searchOnPress={() => supportDashboard ? navigation.navigate('SupportTickets') : openBookings()}
        onRightSearchPress={() => supportDashboard ? navigation.navigate('SupportTickets') : openBookings('pending')}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={supportDashboard ? [
        { label: 'Tickets', icon: 'chatbox-ellipses-outline', color: colors.blue, tourTarget: 'support_tickets', destination: 'SupportTickets', badge: Number(openTickets) > 0 ? String(openTickets) : undefined, onPress: () => navigation.navigate('SupportTickets') },
        { label: 'Messages', icon: 'mail-outline', color: colors.success, destination: 'Messages', onPress: () => navigation.navigate('Messages') },
        { label: 'Register', icon: 'person-add-outline', color: colors.blue, destination: 'AssistedRegistration', onPress: () => navigation.navigate('AssistedRegistration') },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'refresh:service-operations', onPress: loadOverview },
      ] : [
        { label: 'Bookings', aliases: ['Revenue'], icon: profile.icon, color: colors.blue, tourTarget: 'service_bookings', destination: `ServiceBookings:${profile.bookingsType}`, onPress: () => openBookings() },
        { label: 'Pending', icon: 'time-outline', color: colors.success, destination: `ServiceBookings:${profile.bookingsType}:pending`, badge: Number(pendingBookings) > 0 ? String(pendingBookings) : undefined, onPress: () => openBookings('pending') },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.blue, destination: `ServiceBookings:${profile.bookingsType}:completed`, onPress: () => openBookings('completed') },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'refresh:service-operations', onPress: loadOverview },
      ]} />
      {supportDashboard && Number(openTickets) > 0 ? (
        <AlertBanner
          title={`Open tickets: ${openTickets}`}
          destination="SupportTickets"
          onPress={() => navigation.navigate('SupportTickets')}
        />
      ) : null}
      {!supportDashboard && Number(pendingBookings) > 0 ? (
        <AlertBanner
          title={`Pending: ${pendingBookings}`}
          destination={`ServiceBookings:${profile.bookingsType}:pending`}
          onPress={() => openBookings('pending')}
        />
      ) : null}
      {/* One grouped grid, every existing item. For transportation/
          fumigation the Messages/Alerts items restore the old
          TransportShortcuts entrance (it rendered nothing) using the
          workspace's own words; envelope = messages. */}
      <ServiceGrid services={supportDashboard ? [
        ...propertyRequestGridItem,
        { label: 'Lawyer Directory', icon: 'briefcase-outline', destination: 'InternalLawyerDirectory', onPress: () => navigation.navigate('InternalLawyerDirectory') },
        { label: 'Safety Compliance', icon: 'shield-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Admin Pool', icon: 'people-outline', tourTarget: 'support_operations', destination: 'AdminPool', onPress: () => navigation.navigate('AdminPool') },
        { label: 'Activity Feed', icon: 'reader-outline', tourTarget: 'support_audit', destination: 'ActivityFeed', onPress: () => navigation.navigate('ActivityFeed') },
        ...(isSuperSupport ? [{ label: 'All Activity', icon: 'list-outline', destination: 'AllActivity', onPress: () => navigation.navigate('AllActivity') }] : []),
        { label: 'Profile', icon: 'person-circle-outline', destination: 'Profile', onPress: () => navigation.navigate('Profile') },
        ...staffIdGridItem,
        { label: 'Settings', icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        sessionGridItem,
      ] : [
        ...propertyRequestGridItem,
        { label: 'Lawyer Directory', icon: 'briefcase-outline', destination: 'InternalLawyerDirectory', onPress: () => navigation.navigate('InternalLawyerDirectory') },
        { label: 'Safety Compliance', icon: 'shield-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        ...((profile.family === 'transportation' && profile.bookingsType === 'transportation_state') || (profile.family === 'fumigation' && user?.user_type?.includes('state')) ? [{ label: 'Oversight', icon: 'speedometer-outline', destination: 'Oversight', onPress: () => navigation.navigate(profile.family === 'transportation' ? 'AdminTransportationStateDashboard' : 'AdminFumigationStateDashboard', { type: profile.bookingsType }) }] : []),
        { label: 'Messages', icon: 'mail-outline', destination: `TransportWorkspace:messages:${service}`, onPress: () => navigation.navigate('TransportWorkspace', { view: 'messages', service }) },
        { label: 'Alerts', icon: 'notifications-outline', destination: `TransportWorkspace:alerts:${service}`, onPress: () => navigation.navigate('TransportWorkspace', { view: 'alerts', service }) },
        { label: 'Profile', icon: 'person-circle-outline', destination: 'Profile', onPress: () => navigation.navigate('Profile') },
        ...staffIdGridItem,
        { label: 'Settings', icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        sessionGridItem,
      ]} />

      {supportDashboard && isSuperSupport && <NationalSupportReports role={user.user_type} />}
      {supportDashboard && <PropertyProtectionEntry />}
    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
});

export default ServiceOperationsDashboardScreen;
