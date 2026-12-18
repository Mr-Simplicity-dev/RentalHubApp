import { TransportShortcuts } from './TransportWorkspaceScreen';

import React, { useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import AdminAccountActions from '../../components/admin/AdminAccountActions';
import { serviceAdminService } from '../../services/serviceAdminService';
import { supportService } from '../../services/supportService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors } from '../../theme';
import {
  DashboardScreen,
  DashboardSection,
  MainActions,
  MetricCard,
  MetricGrid,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import WorkspaceBoard from '../../components/dashboard/WorkspaceBoard';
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
  const { user } = useContext(AuthContext);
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
        { label: "Escalated", value: stats.escalated_tickets ?? stats.escalatedTickets ?? '—', icon: 'alert-circle-outline', color: '#A66B00' },
        ...(poolAdmins != null ? [{ label: "Support staff", value: poolAdmins, icon: 'people-outline', color: colors.navy }] : []),
        { label: "Average response (hours)", value: responseHours ?? '—', icon: 'speedometer-outline', color: colors.blue },
      ]
    : [
        { label: "Bookings", value: stats.total_bookings ?? stats.totalBookings ?? 0, icon: 'calendar-outline', color: colors.blue },
        { label: "Pending", value: stats.pending_bookings ?? stats.pendingBookings ?? 0, icon: 'time-outline', color: '#A66B00' },
        { label: "Completed", value: stats.completed_bookings ?? stats.completedBookings ?? 0, icon: 'checkmark-circle-outline', color: colors.success },
        { id: 'revenue', label: "Revenue", value: money(stats.total_revenue ?? stats.totalRevenue), icon: 'cash-outline', color: colors.success },
      ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadOverview}
      keyboardShouldPersistTaps={supportDashboard && isSuperSupport ? 'handled' : undefined}>
      <AdminAccountActions navigation={navigation} />

      <StatusCard
        name={String(user?.full_name || profile.title).toUpperCase()}
        meta={profile.eyebrow}
        leftLabel={supportDashboard ? 'Total tickets' : 'Bookings'}
        leftValue={String(supportDashboard ? totalTickets : (stats.total_bookings ?? stats.totalBookings ?? 0))}
        rightLabel={supportDashboard ? 'Open tickets' : 'Pending'}
        rightValue={String(supportDashboard ? (openTickets ?? '—') : (stats.pending_bookings ?? stats.pendingBookings ?? 0))}
        footer={supportDashboard ? `Resolved: ${resolvedTickets ?? '—'} · In progress: ${inProgressTickets ?? '—'}` : `Completed: ${stats.completed_bookings ?? stats.completedBookings ?? 0} · Revenue: ${money(stats.total_revenue ?? stats.totalRevenue)}`}
        searchOnPress={() => supportDashboard ? navigation.navigate('SupportTickets') : navigation.navigate('ServiceBookings', { type: profile.bookingsType })}
      />
      <MainActions actions={supportDashboard ? [
        { label: 'Tickets', icon: 'chatbox-ellipses-outline', color: colors.blue, tourTarget: 'support_tickets', badge: Number(openTickets) > 0 ? String(openTickets) : undefined, onPress: () => navigation.navigate('SupportTickets') },
        { label: 'Messages', icon: 'mail-outline', color: colors.success, onPress: () => navigation.navigate('Messages') },
        { label: 'Register', icon: 'person-add-outline', color: colors.success, onPress: () => navigation.navigate('AssistedRegistration') },
      ] : [
        { label: 'Bookings', icon: profile.icon, color: colors.blue, tourTarget: 'service_bookings', badge: Number(stats.pending_bookings ?? stats.pendingBookings ?? 0) > 0 ? String(stats.pending_bookings ?? stats.pendingBookings) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: profile.bookingsType }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadOverview },
        { label: 'Profile', icon: 'person-circle-outline', color: colors.blue, onPress: () => navigation.navigate('Profile') },
        { label: 'Staff ID', icon: 'id-card-outline', color: colors.success, onPress: () => navigation.navigate('MyStaffIdentity') },
      ]} />
      <ServiceGrid services={supportDashboard ? [
        { label: 'Admin Pool', icon: 'people-outline', tourTarget: 'support_operations', onPress: () => navigation.navigate('AdminPool') },
        { label: 'Activity Feed', icon: 'reader-outline', tourTarget: 'support_audit', onPress: () => navigation.navigate('ActivityFeed') },
        { label: 'Profile', icon: 'person-circle-outline', onPress: () => navigation.navigate('Profile') },
        { label: 'Settings', icon: 'settings-outline', onPress: () => navigation.navigate('Settings') },
      ] : [
        { label: 'Oversight', icon: 'speedometer-outline', onPress: () => navigation.navigate(profile.family === 'transportation' && profile.bookingsType === 'transportation_state' ? 'AdminTransportationStateDashboard' : profile.family === 'fumigation' && user?.user_type?.includes('state') ? 'AdminFumigationStateDashboard' : 'ServiceBookings', { type: profile.bookingsType }) },
        { label: 'Settings', icon: 'settings-outline', onPress: () => navigation.navigate('Settings') },
      ]} />

      {operations && <TransportShortcuts navigation={navigation} service={service} />}

      {supportDashboard ? (
        <DashboardSection title="Ticket report">
          <MetricGrid>
            {cards.map(card => <MetricCard key={card.label} {...card} searchOnPress={() => navigation.navigate('SupportTickets')} />)}
          </MetricGrid>
        </DashboardSection>
      ) : (
        <MetricGrid tourTarget="service_dashboard" tourLabel="Service operations overview">
          {cards.map(card => (
            <MetricCard key={card.label} {...card} searchOnPress={() => navigation.navigate('ServiceBookings', { type: profile.bookingsType })} tourTarget={card.id === 'revenue' ? 'service_payments' : undefined} />
          ))}
        </MetricGrid>
      )}

      {supportDashboard && isSuperSupport && <NationalSupportReports role={user.user_type} />}
      {supportDashboard && <PropertyProtectionEntry />}

      {supportDashboard && isSuperSupport ? (
      <DashboardSection
        title="Service tools"
      >
        <WorkspaceBoard
          collapsible
          groups={[
            {
              title: "Service controls",
              icon: 'construct-outline',
              items: [
                ...(profile.family === 'support' && isSuperSupport
                  ? [
                      {
                        label: "All Activity",
                        icon: 'list-outline',
                        onPress: () => navigation.navigate('AllActivity'),
                      },
                    ]
                  : []),
              ],
            },
          ]}
        />
      </DashboardSection>
      ) : null}
    </DashboardScreen>
  );
};

export default ServiceOperationsDashboardScreen;
