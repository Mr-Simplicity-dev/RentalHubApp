import { TransportShortcuts } from '../service-admin/TransportWorkspaceScreen';

import React, { useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors } from '../../theme';
import {
  DashboardScreen,
  MainActions,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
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

      <StatusCard
        name={'FUMIGATION OVERSIGHT'}
        meta={'Fumigation & Cleaning'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Compliance'], icon: 'calendar-outline', color: colors.blue, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Pending', icon: 'time-outline', color: '#A66B00', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation', statusFilter: 'pending' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.success, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation', statusFilter: 'completed' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />

      <TransportShortcuts navigation={navigation} service="fumigation" />

    </DashboardScreen>
  );
};

export default AdminFumigationDashboardScreen;
