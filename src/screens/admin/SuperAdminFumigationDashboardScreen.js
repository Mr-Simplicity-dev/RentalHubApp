import { TransportShortcuts } from '../service-admin/TransportWorkspaceScreen';

import React, { useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { colors } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  DashboardScreen,
  MainActions,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const SuperAdminFumigationDashboardScreen = ({ navigation }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true, service: 'fumigation' });

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getFumigationStats();
      setStats(pickObject(response, ['data', 'stats']) || {});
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

  const totalBookings = stats?.total_bookings ?? stats?.totalBookings;
  const compliancePercent = stats?.compliance_rate;
  const activeProviders = stats?.active_providers ?? stats?.activeProviders;

  const summaryCards = [
    { label: "Nationwide Bookings", value: totalBookings == null ? '-' : String(totalBookings), icon: 'calendar-outline', color: colors.blue },
    {
      label: "Compliance %",
      value: compliancePercent == null ? '-' : `${compliancePercent}%`,
      icon: 'shield-checkmark-outline',
      color: colors.success,
    },
    { label: "Active Providers", value: activeProviders == null ? '-' : String(activeProviders), icon: 'people-outline', color: colors.navy },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>

      <StatusCard
        name={'NATIONAL FUMIGATION OVERSIGHT'}
        meta={'Fumigation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      {/* One entrance to ServiceBookings: the old Pending/Completed/etc. cards all opened this same unfiltered list (ServiceBookings only reads `type`), so their labels are search aliases here and their counts stay in the hero above. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Compliance', 'Providers'], icon: 'calendar-outline', color: colors.blue, tourTarget: 'service_bookings', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />

      <TransportShortcuts navigation={navigation} service="fumigation" />

    </DashboardScreen>
  );
};

export default SuperAdminFumigationDashboardScreen;
