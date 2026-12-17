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

const AdminFumigationDashboardScreen = ({ navigation }) => {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true, service: 'fumigation' });

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getFumigationStats();
      setStats(pickObject(response, ['data', 'stats']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load fumigation dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    { label: "Pending Bookings", value: stats.pending_bookings ?? stats.pendingBookings ?? '-', icon: 'time-outline', color: '#A66B00' },
    { label: "Completed", value: stats.completed_bookings ?? stats.completedBookings ?? '-', icon: 'checkmark-circle-outline', color: colors.success },
    {
      label: "Compliance Rate",
      value: stats.compliance_rate == null ? '-' : `${stats.compliance_rate}%`,
      icon: 'shield-checkmark-outline',
      color: colors.blue,
    },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>
      <DashboardHero
        eyebrow={"FUMIGATION & CLEANING"}
        title={"Fumigation oversight"}
        subtitle={"Monitor bookings, completions and safety compliance."}
        icon="sparkles-outline"
        onRefresh={loadStats}
      />

      <StatusCard
        name={'FUMIGATION OVERSIGHT'}
        meta={'Fumigation & Cleaning'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      <MainActions actions={[
        { label: 'Pending', icon: 'time-outline', color: colors.blue, badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.success, badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Compliance', icon: 'shield-checkmark-outline', color: colors.blue, badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />
      <AlertBanner title={'Review pending fumigation bookings'} icon="time-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />
      <ServiceGrid services={[
        { label: 'Booking Queue', icon: 'list-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Pending', icon: 'time-outline', badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Compliance', icon: 'shield-checkmark-outline', badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadStats },
      ]} />
      <PromoCard title={'Fumigation oversight'} subtitle={'Monitor bookings, completions and safety compliance.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />

      <TransportShortcuts navigation={navigation} service="fumigation" />


      <DashboardSection title={"Mobile workspaces"}>
        <WorkspaceBoard
          collapsible
          groups={[
            {
              title: "Fumigation & Cleaning",
              icon: 'sparkles-outline',
              items: [
                {
                  label: "Booking Queue",
                  icon: 'sparkles-outline',
                  onPress: () =>
                    navigation.navigate('ServiceBookings', { type: 'fumigation' }),
                },
              ],
            },
          ]}
        />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default AdminFumigationDashboardScreen;
