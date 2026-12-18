import React, { useContext, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { serviceAdminService } from '../../services/serviceAdminService';
import { getErrorMessage, pickObject } from '../../utils/http';
import { colors, radius, typography } from '../../theme';
import {
  AlertBanner,
  DashboardScreen,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import AppText from '../../components/common/AppText';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const SuperAdminTransportationDashboardScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext) || {};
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
  const pendingBookings = dashboard?.pending_bookings ?? dashboard?.pendingBookings;

  const summaryCards = [
    { label: "Total Bookings", value: totalBookings == null ? '-' : String(totalBookings), icon: 'calendar-outline', color: colors.blue },
    { label: "Completed", value: completedBookings == null ? '-' : String(completedBookings), icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Revenue", value: formatCurrency(totalRevenue), icon: 'cash-outline', color: colors.success },
    { label: "Pending", value: pendingBookings == null ? '-' : String(pendingBookings), icon: 'alert-circle-outline', color: colors.blue },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard} showSearch={false}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy script),
          search under the panel scoped to THIS dashboard only, status
          card, 4 round blue/green main actions, conditional pending
          alert with green GO, one white grouped grid. Bell/avatar stay
          in the header (useAdminNotificationHeader); no headset is added
          for staff. Existing buttons/words/destinations only. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>NATIONAL TRANSPORT OVERSIGHT</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        name={String(user?.full_name || 'NATIONAL TRANSPORT OVERSIGHT').toUpperCase()}
        meta={'Transportation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super' })}
        onRightSearchPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'completed' })}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Revenue', 'Total Bookings'], icon: 'calendar-outline', color: colors.blue, tourTarget: 'service_bookings', destination: 'ServiceBookings:transportation_super', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super' }) },
        { label: 'Pending', icon: 'time-outline', color: colors.success, badge: Number(pendingBookings) > 0 ? String(pendingBookings) : undefined, destination: 'ServiceBookings:transportation_super:pending', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'pending' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.blue, destination: 'ServiceBookings:transportation_super:completed', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'completed' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'refresh:transportation_super', onPress: loadDashboard },
      ]} />
      {Number(pendingBookings) > 0 ? (
        <AlertBanner
          title={`Pending Bookings: ${pendingBookings}`}
          destination="ServiceBookings:transportation_super:pending"
          onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation_super', statusFilter: 'pending' })}
        />
      ) : null}
      {/* The old TransportShortcuts entrance rendered nothing, leaving the
          workspace unreachable from here; its Messages/Alerts items (the
          workspace's own words, envelope = messages) are the grouped
          grid. */}
      <ServiceGrid services={[
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Messages', icon: 'mail-outline', destination: 'TransportWorkspace:messages:transport', onPress: () => navigation.navigate('TransportWorkspace', { view: 'messages', service: 'transport' }) },
        { label: 'Alerts', icon: 'notifications-outline', destination: 'TransportWorkspace:alerts:transport', onPress: () => navigation.navigate('TransportWorkspace', { view: 'alerts', service: 'transport' }) },
      ]} />
    </DashboardScreen>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
});

export default SuperAdminTransportationDashboardScreen;
