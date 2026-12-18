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
    { label: "State Revenue", value: stats.total_revenue == null ? '-' : `₦${Number(stats.total_revenue).toLocaleString()}`, icon: 'cash-outline', color: colors.success },
    { label: "Services Used", value: stats.services_used ?? '-', icon: 'navigate-outline', color: colors.navy },
    { label: "Pending", value: stats.pending_bookings ?? '-', icon: 'time-outline', color: '#A66B00' },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>

      <StatusCard
        name={'TRANSPORT OVERSIGHT'}
        meta={'State Transportation'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_state' })}
      />
      {/* One entrance to ServiceBookings: the old Pending/Completed/etc. cards all opened this same unfiltered list (ServiceBookings only reads `type`), so their labels are search aliases here and their counts stay in the hero above. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Revenue', 'Services', 'Pending'], icon: 'calendar-outline', color: colors.blue, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_state' }) },
      ]} />

      <TransportShortcuts navigation={navigation} />

    </DashboardScreen>
  );
};

export default AdminTransportationStateDashboardScreen;
