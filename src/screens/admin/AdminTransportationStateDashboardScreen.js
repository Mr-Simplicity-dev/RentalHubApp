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

const AdminTransportationStateDashboardScreen = ({ navigation }) => {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true });

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getTransportationStateDashboard();
      const data = pickObject(response, ['data']) || {};
      setStats(data.statistics || {});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load state transportation dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    { label: "Total Bookings", value: stats.total_bookings ?? '-', icon: 'business-outline', color: colors.blue },
    { label: "State Revenue", value: `₦${Number(stats.total_revenue ?? 0).toLocaleString()}`, icon: 'cash-outline', color: colors.success },
    { label: "Services Used", value: stats.services_used ?? '-', icon: 'navigate-outline', color: colors.navy },
    { label: "Pending", value: stats.pending_bookings ?? '-', icon: 'time-outline', color: '#A66B00' },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>
      <DashboardHero
        eyebrow={"STATE TRANSPORTATION"}
        title={"Transport oversight"}
        subtitle={"Oversee LGA transportation bookings, revenue and active routes."}
        icon="car-sport-outline"
        onRefresh={loadStats}
      />

      <StatusCard
        name={'TRANSPORT OVERSIGHT'}
        meta={'State Transportation'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_state' })}
      />
      <MainActions actions={[
        { label: 'Bookings', icon: 'business-outline', color: colors.blue, badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Revenue', icon: 'cash-outline', color: colors.success, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Services', icon: 'navigate-outline', color: colors.blue, badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Pending', icon: 'time-outline', color: colors.success, badge: cards[3].value !== '-' ? String(cards[3].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
      ]} />
      <AlertBanner title={'Review pending state transportation bookings'} icon="car-sport-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_state' })} />
      <ServiceGrid services={[
        { label: 'Booking Queue', icon: 'list-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Bookings', icon: 'business-outline', badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Revenue', icon: 'cash-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Services', icon: 'navigate-outline', badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Pending', icon: 'time-outline', badge: cards[3].value !== '-' ? String(cards[3].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadStats },
      ]} />
      <PromoCard title={'Transport oversight'} subtitle={'Oversee LGA transportation bookings, revenue and active routes.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_state' })} />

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
                    navigation.navigate('ServiceBookings', { type: 'transportation_state' }),
                },
              ],
            },
          ]}
        />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default AdminTransportationStateDashboardScreen;
