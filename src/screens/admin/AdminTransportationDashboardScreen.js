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

const AdminTransportationDashboardScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext) || {};
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation, { transport: true });

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await serviceAdminService.getTransportationDashboard();
      const data = pickObject(response, ['data']) || {};
      setStats(data.overview || {});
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
    loadStats();
  }, []);

  const cards = [
    { label: "Total Bookings", value: stats.total_bookings ?? stats.totalBookings ?? '-', icon: 'calendar-outline', color: colors.blue },
    {
      label: "Active Trips",
      // No confirmed/in-progress figures from the API means unknown, not 0.
      value: stats.confirmed_bookings == null && stats.in_progress_bookings == null
        ? '-'
        : Number(stats.confirmed_bookings || 0) + Number(stats.in_progress_bookings || 0),
      icon: 'car-outline',
      color: colors.success,
    },
    { label: "Pending", value: stats.pending_bookings ?? '-', icon: 'time-outline', color: colors.blue },
    { label: "Revenue", value: stats.total_revenue == null && stats.totalRevenue == null ? '-' : `₦${Number(stats.total_revenue ?? stats.totalRevenue).toLocaleString()}`, icon: 'cash-outline', color: colors.success },
  ];
  const pendingBookings = stats.pending_bookings ?? stats.pendingBookings;

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats} showSearch={false}>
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
          <AppText style={styles.brandEyebrow}>TRANSPORTATION DESK</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        name={String(user?.full_name || 'TRANSPORTATION DESK').toUpperCase()}
        meta={'Transport Operations'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'transportation' })}
        onRightSearchPress={() => navigation.navigate('ServiceBookings', { type: 'transportation' })}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Active Trips', 'Revenue', 'Total Bookings'], icon: 'calendar-outline', color: colors.blue, destination: 'ServiceBookings:transportation', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation' }) },
        { label: 'Pending', icon: 'time-outline', color: colors.success, badge: Number(pendingBookings) > 0 ? String(pendingBookings) : undefined, destination: 'ServiceBookings:transportation:pending', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation', statusFilter: 'pending' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.blue, destination: 'ServiceBookings:transportation:completed', onPress: () => navigation.navigate('ServiceBookings', { type: 'transportation', statusFilter: 'completed' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'refresh:transportation', onPress: loadStats },
      ]} />
      {Number(pendingBookings) > 0 ? (
        <AlertBanner
          title={`Pending Bookings: ${pendingBookings}`}
          destination="ServiceBookings:transportation:pending"
          onPress={() => navigation.navigate('ServiceBookings', { type: 'transportation', statusFilter: 'pending' })}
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

export default AdminTransportationDashboardScreen;
