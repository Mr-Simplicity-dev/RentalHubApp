import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import {Alert, FlatList, ScrollView, StyleSheet, TouchableOpacity, View} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { legalService } from '../../services/legalService';
import { getErrorMessage, pickList } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import TourTarget, { useTourTarget } from '../../components/tour/TourTarget';
import {
  TourScrollProvider,
  useTourScrollController,
} from '../../components/tour/TourScrollContext';
import { useAccessibilityPreferences } from '../../hooks/useAccessibilityPreferences';

import AppText from '../../components/common/AppText';
import { AlertBanner, MainActions, ServiceGrid, StatusCard } from '../../components/dashboard/DashboardKit';
import { DashboardSearchBar, DashboardSearchProvider } from '../../components/dashboard/DashboardSearch';
const LawyerDashboardScreen = ({ navigation, route }) => {
  const interfaceLanguage = useInterfaceLanguage();
  const { user } = useContext(AuthContext) || {};
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const view = ['clients', 'locations'].includes(route?.params?.view) ? route.params.view : 'properties';
  const [groupFilter, setGroupFilter] = useState(null);
  const { reduceMotion } = useAccessibilityPreferences();
  const tourScroll = useTourScrollController({ animated: !reduceMotion });
  const evidenceTargetProps = useTourTarget('lawyer_evidence', {
    label: ui("Verify evidence"),
    padding: 6,
    radius: radius.pill,
  });

  useAdminNotificationHeader(navigation);

  const loadProperties = async () => {
    setLoading(true);
    try {
      const response = await legalService.getAuthorizedProperties();
      setProperties(pickList(response, ['data', 'properties']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not load lawyer properties'),
      });
    } finally {
      setLoading(false);
    }
  };

  const loadDisputes = async (property) => {
    setSelectedProperty(property);
    try {
      const response = await legalService.getPropertyDisputes(property.id);
      setDisputes(pickList(response, ['data', 'disputes']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, ui("Could not load disputes")),
      });
    }
  };

  const resolveDispute = async (id) => {
    try {
      await legalService.resolveDispute(id);
      if (selectedProperty) {
        await loadDisputes(selectedProperty);
      }
      Toast.show({ type: 'success', text1: ui("Dispute resolved") });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: ui("Failed"),
        text2: getErrorMessage(error, 'Could not resolve dispute'),
      });
    }
  };

  useEffect(() => {
    loadProperties();
  }, []);

  useEffect(() => { setGroupFilter(null); }, [view]);

  const clientKey = (property) => property.client_email || property.client_name || '';
  const locationKey = (property) => [property.city, property.state_name || property.state].filter(Boolean).join(', ');
  const groups = view === 'properties' ? [] : [...properties.reduce((map, property) => {
    const key = view === 'clients' ? clientKey(property) : locationKey(property);
    if (!key) return map;
    const group = map.get(key) || { key, label: view === 'clients' ? (property.client_name || key) : key, detail: view === 'clients' ? (property.client_email || '') : '', count: 0 };
    group.count += 1;
    map.set(key, group);
    return map;
  }, new Map()).values()];
  const visibleProperties = groupFilter
    ? properties.filter((property) => (view === 'clients' ? clientKey(property) : locationKey(property)) === groupFilter)
    : properties;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
    <DashboardSearchProvider extraItems={[
      ...properties.map((property) => ({
        label: property.title,
        subLabels: [[property.city, property.state_name || property.state].filter(Boolean).join(', '), property.client_name].filter(Boolean),
        icon: 'business-outline',
        destination: `property:${property.id}`,
        onPress: () => loadDisputes(property),
      })),
      ...groups.map((group) => ({
        label: group.label,
        subLabels: [group.detail, view === 'clients' ? ui('Clients') : ui('Locations')].filter(Boolean),
        icon: view === 'clients' ? 'people-outline' : 'location-outline',
        destination: `${view}:${group.key}`,
        onPress: () => setGroupFilter(group.key),
      })),
    ]}>
    <TourScrollProvider controller={tourScroll}>
    <ScrollView
      ref={tourScroll.scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      onScroll={tourScroll.onScroll}
      scrollEventThrottle={16}
    >
      {/* Fintech layout/grouping only, in Amana RentalHub colours: navy
          brand panel (real logo, Amana in its original burgundy
          AmanaScript — never yellow), scoped search under the panel,
          status card, 4 round main actions. Headset/bell/avatar stay in
          the navigation header (top-right), not duplicated in the panel.
          The conditional Property Protection entry and the authorised
          properties / disputes lists follow below. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>{ui('LAWYER')}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>{ui('Hello, ')}{String(user?.full_name || 'there').split(' ')[0]}</AppText>
        </View>
      </View>
      <DashboardSearchBar />
      <StatusCard
        tourTarget="lawyer_status"
        name={ui('LEGAL WORKSPACE')}
        meta={selectedProperty?.title || ui('Lawyer')}
        leftLabel={ui('Authorised properties')}
        leftValue={loading && !properties.length ? '—' : String(properties.length)}
        rightLabel={ui('Disputes')}
        rightValue={selectedProperty ? String(disputes.length) : '—'}
        footer={selectedProperty ? `${ui('Selected')}: ${selectedProperty.title}` : ui('Review authorised properties and resolve disputes')}
        searchOnPress={() => navigation.navigate('LawyerDashboard', { view: 'properties' })}
        onRightSearchPress={() => disputes[0] ? navigation.navigate('DisputeDetails', { disputeId: disputes[0].id }) : navigation.navigate('VerifyCase')}
      />
      <MainActions actions={[
        { label: ui('Verify'), icon: 'shield-checkmark-outline', color: colors.blue, destination: 'VerifyCase', onPress: () => navigation.navigate('VerifyCase') },
        { label: ui('Refresh'), icon: 'refresh-outline', color: colors.success, badge: properties.length ? String(properties.length) : undefined, destination: 'lawyer-refresh', onPress: loadProperties },
        { label: ui('Migration'), icon: 'swap-horizontal-outline', color: colors.blue, destination: 'StateMigration', onPress: () => navigation.navigate('StateMigration') },
        { label: ui('Trace'), icon: 'document-text-outline', color: colors.success, badge: disputes.length ? String(disputes.length) : undefined, destination: disputes[0] ? `DisputeDetails:${disputes[0].id}` : 'VerifyCase', onPress: () => disputes[0] ? navigation.navigate('DisputeDetails', { disputeId: disputes[0].id }) : navigation.navigate('VerifyCase') },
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
      ]} />
      {disputes.some((item) => item.status !== 'resolved') ? (
        <AlertBanner
          title={`${disputes.filter((item) => item.status !== 'resolved').length} ${ui('Disputes')}`}
          destination={`DisputeDetails:${disputes.find((item) => item.status !== 'resolved')?.id}`}
          onPress={() => navigation.navigate('DisputeDetails', { disputeId: disputes.find((item) => item.status !== 'resolved')?.id })}
        />
      ) : null}
<PropertyProtectionEntry />

      <TourTarget id="lawyer_cases" label={ui("Authorised cases")} padding={8} radius={radius.md}>
        <View>
          <AppText style={styles.sectionTitle}>{view === 'clients' && !groupFilter ? ui('Clients') : view === 'locations' && !groupFilter ? ui('Locations') : ui("Authorised properties")}</AppText>
        </View>
      </TourTarget>

      {loading ? (
        <AppText style={styles.empty}>{ui("Loading...")}</AppText>
      ) : view !== 'properties' && !groupFilter ? (
        groups.length ? groups.map((group) => (
          <TouchableOpacity key={group.key} style={styles.card} accessibilityRole="button"
            accessibilityLabel={`${group.label}, ${group.count} ${ui('properties')}`}
            onPress={() => setGroupFilter(group.key)}>
            <AppText style={styles.cardTitle}>{group.label}</AppText>
            {group.detail ? <AppText style={styles.cardMeta}>{group.detail}</AppText> : null}
            <AppText style={styles.cardMeta}>{group.count} {ui('authorised properties')}</AppText>
            <View style={styles.cardArrow}><Icon name="chevron-forward" size={18} color={colors.blue} /></View>
          </TouchableOpacity>
        )) : <AppText style={styles.empty}>{view === 'clients' ? ui('No clients yet.') : ui('No locations yet.')}</AppText>
      ) : (
        <>
        {groupFilter ? (
          <TouchableOpacity accessibilityRole="button" onPress={() => setGroupFilter(null)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText style={styles.linkText}>{view === 'clients' ? ui('Show all clients') : ui('Show all locations')}</AppText>
          </TouchableOpacity>
        ) : null}
        <FlatList
          data={visibleProperties}
          scrollEnabled={false}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item, index }) => {
            const propertyCard = (
              <TouchableOpacity
                style={[styles.card, selectedProperty?.id === item.id && styles.cardActive]}
                onPress={() => loadDisputes(item)}
              >
                <AppText style={styles.cardTitle}>{item.title}</AppText>
                <AppText style={styles.cardMeta}>
                  {[item.city, item.state_name || item.state].filter(Boolean).join(', ')}
                </AppText>
                <View style={styles.cardArrow}><Icon name="chevron-forward" size={18} color={colors.blue} /></View>
                <AppText style={styles.cardMeta}>{ui("Assigned by")}{item.assigned_by_name || item.client_name || ui("Unknown")}
                  {item.client_name ? ui(" for {value0}", {value0: (item.client_name)}) : ''}
                </AppText>
              </TouchableOpacity>
            );

            return index === 0 ? (
              <TourTarget
                id="lawyer_clients"
                label={ui("Client property assignments")}
                padding={6}
                radius={radius.md}
              >
                {propertyCard}
              </TourTarget>
            ) : propertyCard;
          }}
          ListEmptyComponent={(
            <TourTarget
              id="lawyer_clients"
              label={ui("Client property assignments")}
              padding={6}
              radius={radius.md}
            >
              <AppText style={styles.empty}>{ui("No authorized properties.")}</AppText>
            </TourTarget>
          )}
        />
        </>
      )}

      {selectedProperty ? (
        <>
          <AppText style={styles.sectionTitle}>{ui("Disputes for ")}{selectedProperty.title}</AppText>
          {disputes.length === 0 ? (
            <AppText style={styles.empty}>{ui("No disputes found.")}</AppText>
          ) : (
            disputes.map((item) => (
              <View key={item.id} style={styles.card}>
                <AppText style={styles.cardTitle}>{ui("Dispute #")}{item.id}</AppText>
                <AppText style={styles.cardMeta}>{ui("Status: ")}{item.status || ui("open")}</AppText>
                <AppText style={styles.cardText}>{item.description || ui('No description available')}</AppText>
                <View style={styles.row}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('VerifyCase', { disputeId: item.id })}
                  >
                    <AppText style={styles.linkText}>{ui("Verify Integrity")}</AppText>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('DisputeDetails', { disputeId: item.id })}
                  >
                    <AppText style={styles.linkText}>{ui("Trace Dispute")}</AppText>
                  </TouchableOpacity>
                  {item.status !== "resolved" ? (
                    <TouchableOpacity onPress={() =>
                      Alert.alert(ui("Resolve dispute?"), ui("Mark this dispute as resolved?"), [
                        { text: ui("Cancel"), style: 'cancel' },
                        { text: ui("Resolve"), onPress: () => resolveDispute(item.id) },
                      ])
                    }>
                      <AppText style={styles.linkWarn}>{ui("Resolve")}</AppText>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </>
      ) : null}
    </ScrollView>
    </TourScrollProvider>
    </DashboardSearchProvider>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  brandPanel: { backgroundColor: colors.accountNavy || colors.navy, borderRadius: radius.lg, padding: 14, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLine: { color: colors.white, fontFamily: typography.bold, fontSize: 17, lineHeight: 22 },
  // Amana keeps its ORIGINAL burgundy colour and script font — never yellow.
  brandAmana: { color: '#a12a40', fontFamily: 'AmanaScript', fontSize: 20, letterSpacing: 0.5 },
  brandEyebrow: { color: colors.gold, fontFamily: typography.bold, fontSize: 12, lineHeight: 18, letterSpacing: 0.8 },
  brandTitle: { color: colors.white, fontFamily: typography.semibold, fontSize: 20, lineHeight: 26, marginTop: 2 },
  safeArea: { flex: 1, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 18, paddingBottom: 30 },
  hero: { backgroundColor: colors.navy, borderRadius: radius.lg, padding: 20 },
  heroTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  heroIcon: { alignItems: 'center', backgroundColor: 'rgba(255,201,40,0.14)', borderRadius: 21, height: 42, justifyContent: 'center', width: 42 },
  verifyButton: { alignItems: 'center', backgroundColor: colors.gold, borderRadius: radius.pill, flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingVertical: 9 },
  verifyText: { color: colors.navy, fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18 },
  heroEyebrow: { color: '#9BC3F4', fontFamily: typography.bold, fontSize: typeScale.xs, lineHeight: 18, letterSpacing: 0.8, marginTop: 16 },
  title: { fontSize: typeScale.xl, lineHeight: 32, fontFamily: typography.semibold, color: colors.white, marginTop: 4 },
  heroText: { color: '#AFC2DF', fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, marginTop: 6 },
  sectionTitle: { fontSize: typeScale.md, lineHeight: 26, fontFamily: typography.semibold, color: colors.ink, marginTop: 22, marginBottom: 9 },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
    position: 'relative',
  },
  cardActive: { borderColor: colors.blue, backgroundColor: colors.surfaceBlue },
  cardTitle: { fontSize: typeScale.base, lineHeight: 24, fontFamily: typography.bold, color: colors.ink },
  cardMeta: { marginTop: 4, color: colors.muted, fontFamily: typography.regular, fontSize: typeScale.xs, lineHeight: 18, paddingRight: 20 },
  cardText: { marginTop: 8, color: colors.text, fontFamily: typography.regular },
  cardArrow: { position: 'absolute', right: 12, top: 18 },
  row: { flexDirection: 'row', gap: 16, marginTop: 10, flexWrap: 'wrap' },
  linkText: { color: colors.blue, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
  linkWarn: { color: colors.danger, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
  empty: { color: colors.muted, fontFamily: typography.regular },
  migrationLink: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderColor: colors.blue,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  migrationLinkText: { color: colors.blue, fontFamily: typography.semibold, fontSize: typeScale.xs, lineHeight: 18 },
});

export default LawyerDashboardScreen;
