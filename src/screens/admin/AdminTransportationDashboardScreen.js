import { TransportShortcuts } from '../service-admin/TransportWorkspaceScreen';


import React, { useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors } from '../../theme';
import {
  AlertBanner,
  DashboardHero,
  DashboardScreen,
  DashboardSection,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import WorkspaceBoard from '../../components/dashboard/WorkspaceBoard';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const AdminTransportationDashboardScreen = ({ navigation }) => {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true });

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getTransportationDashboard();
      const data = pickObject(response, ['data']) || {};
      setStats(data.overview || {});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load transportation dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    { label: "Total Bookings", value: stats.total_bookings ?? stats.totalBookings ?? '-', icon: 'calendar-outline', color: colors.blue },
    {
      label: "Active Trips",
      value: Number(stats.confirmed_bookings || 0) + Number(stats.in_progress_bookings || 0),
      icon: 'car-outline',
      color: colors.success,
    },
    { label: "Pending", value: stats.pending_bookings ?? '-', icon: 'time-outline', color: '#A66B00' },
    { label: "Revenue", value: `₦${Number(stats.total_revenue ?? stats.totalRevenue ?? 0).toLocaleString()}`, icon: 'cash-outline', color: colors.success },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>
      <DashboardHero
        eyebrow={"TRANSPORT OPERATIONS"}
        title={"Transportation desk"}
        subtitle={"Monitor bookings, trips, dispatches and revenue."}
        icon="car-outline"
        onRefresh={loadStats}
      />

      <StatusCard
        name={'TRANSPORTATION DESK'}
        meta={'Transport Operations'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation' })}
      />
      <MainActions actions={[
        { label: 'Bookings', icon: 'calendar-outline', color: colors.blue, badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Active Trips', icon: 'car-outline', color: colors.success, badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Pending', icon: 'time-outline', color: colors.blue, badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Revenue', icon: 'cash-outline', color: colors.success, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
      ]} />
      <AlertBanner title={'Review pending transportation bookings'} icon="car-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation' })} />
      <ServiceGrid services={[
        { label: 'Booking Queue', icon: 'list-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Bookings', icon: 'calendar-outline', badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Active Trips', icon: 'car-outline', badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Pending', icon: 'time-outline', badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Revenue', icon: 'cash-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadStats },
      ]} />
      <PromoCard title={'Transportation desk'} subtitle={'Monitor bookings, trips, dispatches and revenue.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation' })} />

      <TransportShortcuts navigation={navigation} />


      <DashboardSection title={"Mobile workspaces"}>
        <WorkspaceBoard
          collapsible
          groups={[
            {
              title: "Transportation",
              icon: 'car-outline',
              items: [
                {
                  label: "Booking Queue",
                  icon: 'car-outline',
                  onPress: () =>
                    navigation.navigate('ServiceBookings', { type: 'transportation' }),
                },
              ],
            },
          ]}
        />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default AdminTransportationDashboardScreen;
