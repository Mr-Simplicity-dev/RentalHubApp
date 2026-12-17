import { TransportShortcuts } from '../service-admin/TransportWorkspaceScreen';


import React, { useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { colors } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';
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

const formatCurrency = (value) => `₦${Number(value || 0).toLocaleString()}`;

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

  const totalBookings = dashboard?.total_bookings ?? dashboard?.totalBookings ?? 0;
  const completedBookings = dashboard?.completed_bookings ?? 0;
  const totalRevenue = dashboard?.total_revenue ?? dashboard?.totalRevenue ?? 0;
  const pendingBookings = dashboard?.pending_bookings ?? 0;

  const summaryCards = [
    { label: "Total Bookings", value: String(totalBookings), icon: 'calendar-outline', color: colors.blue },
    { label: "Completed", value: String(completedBookings), icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Revenue", value: formatCurrency(totalRevenue), icon: 'cash-outline', color: colors.success },
    { label: "Pending", value: String(pendingBookings), icon: 'alert-circle-outline', color: '#A66B00' },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard}>
      <DashboardHero
        eyebrow={"TRANSPORTATION"}
        title={"National transport oversight"}
        subtitle={"Monitor nationwide bookings, active LGAs, revenue and pending operational issues."}
        icon="car-outline"
        onRefresh={loadDashboard}
      />

      <StatusCard
        name={'NATIONAL TRANSPORT OVERSIGHT'}
        meta={'Transportation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super' })}
      />
      <MainActions actions={[
        { label: 'Bookings', icon: 'calendar-outline', color: colors.blue, badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.success, badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Revenue', icon: 'cash-outline', color: colors.blue, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Pending', icon: 'alert-circle-outline', color: colors.success, badge: summaryCards[3].value !== '-' ? String(summaryCards[3].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
      ]} />
      <AlertBanner title={'Review pending national transportation bookings'} icon="car-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super' })} />
      <ServiceGrid services={[
        { label: 'Booking Queue', icon: 'list-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Bookings', icon: 'calendar-outline', badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Revenue', icon: 'cash-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Pending', icon: 'alert-circle-outline', badge: summaryCards[3].value !== '-' ? String(summaryCards[3].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadDashboard },
      ]} />
      <PromoCard title={'National transport oversight'} subtitle={'Monitor nationwide bookings, active LGAs, revenue and pending operational issues.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super' })} />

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
                  tourTarget: 'service_bookings',
                  icon: 'car-outline',
                  onPress: () =>
                    navigation.navigate('ServiceBookings', { type: 'transportation_super' }),
                },
              ],
            },
          ]}
        />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default SuperAdminTransportationDashboardScreen;
