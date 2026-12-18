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
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      {/* One entrance to ServiceBookings: the old Pending/Completed/etc. cards all opened this same unfiltered list (ServiceBookings only reads `type`), so their labels are search aliases here and their counts stay in the hero above. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Completed', 'Compliance', 'Total Bookings'], icon: 'calendar-outline', color: colors.blue, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />

      <TransportShortcuts navigation={navigation} service="fumigation" />

    </DashboardScreen>
  );
};

export default AdminFumigationStateDashboardScreen;
