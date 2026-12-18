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

const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const SuperAdminTransportationDashboardScreen = ({ navigation }) => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true });

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getTransportationSuperDashboard();
      const data = pickObject(response, ['data', 'dashboard']) || {};
      setDashboard(data.national_statistics || {});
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
    loadDashboard();
  }, []);

  const totalBookings = dashboard?.total_bookings ?? dashboard?.totalBookings;
  const completedBookings = dashboard?.completed_bookings;
  const totalRevenue = dashboard?.total_revenue ?? dashboard?.totalRevenue;
  const pendingBookings = dashboard?.pending_bookings;

  const summaryCards = [
    { label: "Total Bookings", value: totalBookings == null ? '-' : String(totalBookings), icon: 'calendar-outline', color: colors.blue },
    { label: "Completed", value: completedBookings == null ? '-' : String(completedBookings), icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Revenue", value: formatCurrency(totalRevenue), icon: 'cash-outline', color: colors.success },
    { label: "Pending", value: pendingBookings == null ? '-' : String(pendingBookings), icon: 'alert-circle-outline', color: '#A66B00' },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard}>

      <StatusCard
        name={'NATIONAL TRANSPORT OVERSIGHT'}
        meta={'Transportation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super' })}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Revenue'], icon: 'calendar-outline', color: colors.blue, tourTarget: 'service_bookings', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Pending', icon: 'time-outline', color: '#A66B00', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'pending' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.success, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'completed' }) },
      ]} />

      <TransportShortcuts navigation={navigation} />

    </DashboardScreen>
  );
};

export default SuperAdminTransportationDashboardScreen;
