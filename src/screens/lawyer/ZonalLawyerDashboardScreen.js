import LawyerTransfers from '../../components/admin/LawyerTransfers';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import AppText from '../../components/common/AppText';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import Toast from 'react-native-toast-message';
import { legalService } from '../../services/legalService';
import { colors, radius, typography } from '../../theme';
import { getErrorMessage, pickList } from '../../utils/http';
import {
  DashboardScreen,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';

const ZonalLawyerDashboardScreen = ({ navigation }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext) || {};
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await legalService.getAuthorizedProperties();
      setProperties(pickList(response, ['data', 'properties']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not load zonal lawyer dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const representedClients = new Set(
    properties
      .map((property) => property.client_email || property.client_name)
      .filter(Boolean)
  ).size;
  const coveredLocations = new Set(
    properties
      .map((property) => {
        const state = property.state_name || property.state || '';
        return [property.city, state].filter(Boolean).join(', ');
      })
      .filter(Boolean)
  ).size;

  const summaryCards = [
    { label: ui("Authorized Properties"), value: loading && !properties.length ? '—' : String(properties.length), icon: 'business-outline', color: colors.blue },
    { label: ui("Represented Clients"), value: loading && !properties.length ? '—' : String(representedClients), icon: 'people-outline', color: colors.success },
    { label: ui("Covered Locations"), value: loading && !properties.length ? '—' : String(coveredLocations), icon: 'location-outline', color: colors.blue },
  ];

  const searchItems = [
    ...properties.map((property) => ({
      label: property.title,
      subLabels: [[property.city, property.state_name || property.state].filter(Boolean).join(', '), property.client_name].filter(Boolean),
      icon: 'business-outline',
      destination: `property:${property.id}`,
      onPress: () => navigation.navigate('LawyerDashboard', { view: 'properties' }),
    })),
    ...[...new Set(properties.map((property) => property.client_name).filter(Boolean))].map((clientName) => ({
      label: clientName,
      subLabels: [ui('Clients')],
      icon: 'people-outline',
      destination: `client:${clientName}`,
      onPress: () => navigation.navigate('LawyerDashboard', { view: 'clients' }),
    })),
    ...[...new Set(properties.map((property) => [property.city, property.state_name || property.state].filter(Boolean).join(', ')).filter(Boolean))].map((location) => ({
      label: location,
      subLabels: [ui('Locations')],
      icon: 'location-outline',
      destination: `location:${location}`,
      onPress: () => navigation.navigate('LawyerDashboard', { view: 'locations' }),
    })),
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard} showSearch={false} searchItems={searchItems}>
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy
          AmanaScript — never yellow), scoped search under the panel,
          status card, 4 round main actions. Headset/bell/avatar stay in
          the navigation header (top-right), not duplicated in the panel.
          Conditional Property Protection and lawyer transfers follow. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{ui('ZONAL LAWYER')}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>{ui('Hello, ')}{String(user?.full_name || 'there').split(' ')[0]}</AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        tourTarget="zonal_lawyer_status"
        name={ui('ZONAL LEGAL OVERSIGHT')}
        meta={ui('Zonal Lawyer')}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('LawyerDashboard', { view: 'properties' })}
        onRightSearchPress={() => navigation.navigate('LawyerDashboard', { view: 'clients' })}
      />
      <MainActions actions={[
        { label: ui('Properties'), icon: 'business-outline', color: colors.blue, badge: summaryCards[0].value !== '—' ? String(summaryCards[0].value) : undefined, destination: 'LawyerDashboard:properties', onPress: () => navigation.navigate('LawyerDashboard', { view: 'properties' }) },
        { label: ui('Clients'), icon: 'people-outline', color: colors.success, badge: summaryCards[1].value !== '—' ? String(summaryCards[1].value) : undefined, destination: 'LawyerDashboard:clients', onPress: () => navigation.navigate('LawyerDashboard', { view: 'clients' }) },
        { label: ui('Locations'), aliases: [ui('States')], icon: 'location-outline', color: colors.blue, badge: summaryCards[2].value !== '—' ? String(summaryCards[2].value) : undefined, destination: 'LawyerDashboard:locations', onPress: () => navigation.navigate('LawyerDashboard', { view: 'locations' }) },
        { label: ui('Verify'), icon: 'shield-checkmark-outline', color: colors.success, destination: 'VerifyCase', onPress: () => navigation.navigate('VerifyCase') },
      ]} />
      <ServiceGrid services={[
        { label: ui('Property Market'), icon: 'home-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: ui('Create property request'), icon: 'megaphone-outline', destination: 'PropertyAlertRequest', onPress: () => navigation.navigate('PropertyAlertRequest') },
        { label: ui('Location'), icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: ui('Court Bundle'), icon: 'briefcase-outline', destination: 'CourtBundle', onPress: () => navigation.navigate('CourtBundle') },
        { label: ui('My Disputes'), icon: 'shield-half-outline', destination: 'MyDisputes', onPress: () => navigation.navigate('MyDisputes') },
        { label: ui('Property Reports'), icon: 'alert-circle-outline', destination: 'MyDamageReports', onPress: () => navigation.navigate('MyDamageReports') },
        { label: ui('My Subscriptions'), icon: 'key-outline', destination: 'SubscribedProperties', onPress: () => navigation.navigate('SubscribedProperties') },
        { label: ui('Careers'), icon: 'briefcase-outline', destination: 'Careers', onPress: () => navigation.navigate('Careers') },
        { label: ui('Transport Bookings'), icon: 'bus-outline', destination: 'TransportationBookings', onPress: () => navigation.navigate('TransportationBookings') },
        { label: ui('Fumigation Bookings'), icon: 'sparkles-outline', destination: 'FumigationCleaningBookings', onPress: () => navigation.navigate('FumigationCleaningBookings') },
        { label: ui('Migration'), icon: 'swap-horizontal-outline', destination: 'StateMigration', onPress: () => navigation.navigate('StateMigration') },
      ]} />
<PropertyProtectionEntry />

      <LawyerTransfers />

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

export default ZonalLawyerDashboardScreen;
