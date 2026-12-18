import { TransportShortcuts } from '../service-admin/TransportWorkspaceScreen';

import React, { useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors } from '../../theme';
import {
  AlertBanner,
  DashboardScreen,
  MainActions,
  PromoCard,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const AdminFumigationStateDashboardScreen = ({ navigation }) => {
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
        text2: getErrorMessage(error, 'Could not load state fumigation dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    { label: "Completed", value: stats.completed_bookings ?? '-', icon: 'checkmark-circle-outline', color: colors.blue },
    {
      label: "State Compliance",
      value: stats.compliance_rate == null ? '-' : `${stats.compliance_rate}%`,
      icon: 'shield-checkmark-outline',
      color: colors.success,
    },
    { label: "Total Bookings", value: stats.total_bookings ?? stats.totalBookings ?? '-', icon: 'calendar-outline', color: colors.navy },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>

      <StatusCard
        name={'STATE FUMIGATION OVERSIGHT'}
        meta={'State Fumigation'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      <MainActions actions={[
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.blue, badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Compliance', icon: 'shield-checkmark-outline', color: colors.success, badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Total Bookings', icon: 'calendar-outline', color: colors.blue, badge: cards[2].value !== '-' ? String(cards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />
      <AlertBanner title={'Review state fumigation bookings'} icon="sparkles-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />
      <PromoCard title={'State fumigation oversight'} subtitle={'Oversee completed work, safety compliance and total bookings across the assigned state.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />

      <TransportShortcuts navigation={navigation} service="fumigation" />

    </DashboardScreen>
  );
};

export default AdminFumigationStateDashboardScreen;
