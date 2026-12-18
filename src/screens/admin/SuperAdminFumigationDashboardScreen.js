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

const SuperAdminFumigationDashboardScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext) || {};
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
  const pendingBookings = stats?.pending_bookings ?? stats?.pendingBookings;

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
          <AppText style={styles.brandEyebrow}>NATIONAL FUMIGATION OVERSIGHT</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        name={String(user?.full_name || 'NATIONAL FUMIGATION OVERSIGHT').toUpperCase()}
        meta={'Fumigation'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
        onRightSearchPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation' })}
      />
      {/* Bookings = all; Pending/Completed open the same list filtered by status. */}
      <MainActions actions={[
        { label: 'Bookings', aliases: ['Compliance', 'Providers', 'Active Providers', 'Nationwide Bookings'], icon: 'calendar-outline', color: colors.blue, tourTarget: 'service_bookings', destination: 'ServiceBookings:fumigation', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation' }) },
        { label: 'Pending', icon: 'time-outline', color: colors.success, badge: Number(pendingBookings) > 0 ? String(pendingBookings) : undefined, destination: 'ServiceBookings:fumigation:pending', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation', statusFilter: 'pending' }) },
        { label: 'Completed', icon: 'checkmark-circle-outline', color: colors.blue, destination: 'ServiceBookings:fumigation:completed', onPress: () => navigation.navigate('ServiceBookings', { type: 'fumigation', statusFilter: 'completed' }) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'refresh:fumigation', onPress: loadStats },
      ]} />
      {Number(pendingBookings) > 0 ? (
        <AlertBanner
          title={`Pending Bookings: ${pendingBookings}`}
          destination="ServiceBookings:fumigation:pending"
          onPress={() => navigation.navigate('ServiceBookings', { type: 'fumigation', statusFilter: 'pending' })}
        />
      ) : null}
      {/* The old TransportShortcuts entrance rendered nothing, leaving the
          workspace unreachable from here; its Messages/Alerts items (the
          workspace's own words, envelope = messages) are the grouped
          grid. */}
      <ServiceGrid services={[
        { label: 'Safety Compliance', icon: 'shield-checkmark-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Messages', icon: 'mail-outline', destination: 'TransportWorkspace:messages:fumigation', onPress: () => navigation.navigate('TransportWorkspace', { view: 'messages', service: 'fumigation' }) },
        { label: 'Alerts', icon: 'notifications-outline', destination: 'TransportWorkspace:alerts:fumigation', onPress: () => navigation.navigate('TransportWorkspace', { view: 'alerts', service: 'fumigation' }) },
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

export default SuperAdminFumigationDashboardScreen;
