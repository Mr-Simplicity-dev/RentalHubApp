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

  const totalBookings = stats?.total_bookings ?? stats?.totalBookings ?? 0;
  const compliancePercent = stats?.compliance_rate;
  const activeProviders = stats?.active_providers ?? stats?.activeProviders ?? 0;

  const summaryCards = [
    { label: "Nationwide Bookings", value: String(totalBookings), icon: 'calendar-outline', color: colors.blue },
    {
      label: "Compliance %",
      value: compliancePercent == null ? '-' : `${compliancePercent}%`,
      icon: 'shield-checkmark-outline',
      color: colors.success,
    },
    { label: "Active Providers", value: String(activeProviders), icon: 'people-outline', color: colors.navy },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats}>
      <DashboardHero
        eyebrow={"FUMIGATION"}
        title={"National fumigation oversight"}
        subtitle={"Monitor nationwide bookings, provider compliance and active service providers."}
        icon="sparkles-outline"
        onRefresh={loadStats}
      />

      <StatusCard
        name={'NATIONAL FUMIGATION OVERSIGHT'}
        meta={'Fumigation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      <MainActions actions={[
        { label: 'Bookings', icon: 'calendar-outline', color: colors.blue, badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Compliance', icon: 'shield-checkmark-outline', color: colors.success, badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Providers', icon: 'people-outline', color: colors.blue, badge: summaryCards[2].value !== '-' ? String(summaryCards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, onPress: loadStats },
      ]} />
      <AlertBanner title={'Review nationwide fumigation bookings'} icon="sparkles-outline" onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />
      <ServiceGrid services={[
        { label: 'Booking Queue', icon: 'list-outline', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Bookings', icon: 'calendar-outline', badge: summaryCards[0].value !== '-' ? String(summaryCards[0].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Compliance', icon: 'shield-checkmark-outline', badge: summaryCards[1].value !== '-' ? String(summaryCards[1].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Providers', icon: 'people-outline', badge: summaryCards[2].value !== '-' ? String(summaryCards[2].value) : undefined, onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadStats },
      ]} />
      <PromoCard title={'National fumigation oversight'} subtitle={'Monitor nationwide bookings, provider compliance and active service providers.'} actionLabel={'Go'} onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })} />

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
                  tourTarget: 'service_bookings',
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

export default SuperAdminFumigationDashboardScreen;
