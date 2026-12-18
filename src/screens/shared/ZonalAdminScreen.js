import React, { useCallback, useContext, useState } from 'react';
import { AuthContext } from '../../context/AuthContext';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { entryFor } from '../../propertyProtection/workflow.cjs';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { useFocusEffect } from '@react-navigation/native';
import {
  InfoRow,
  PremiumCard,
  PremiumCenter,
} from '../../components/common/PremiumLayout';
import { zonalAdminService } from '../../services/zonalAdminService';
import { getErrorMessage } from '../../utils/http';
import { colors, radius, typography, typeScale } from '../../theme';
import Button from '../../components/common/Button';
import AppText from '../../components/common/AppText';
import TourTarget from '../../components/tour/TourTarget';
import { AlertBanner, DashboardScreen, MainActions, ServiceGrid, StatusCard } from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const ZonalAdminScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext);
  useAdminNotificationHeader(navigation);

  // Property Protection entrance regrouped from its old stacked section
  // into the service grid; same entry, route guard and destination.
  const protectionEntry = (() => {
    const entry = entryFor(user);
    const routeNames = navigation.getState?.()?.routeNames || [];
    return entry && (!routeNames.length || routeNames.includes('PropertyProtection')) ? entry : null;
  })();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await zonalAdminService.getDashboard();
      setData(response?.data || null);
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(err, 'Could not load your zonal dashboard'),
      });
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return <PremiumCenter loading title={"Loading zonal overview"} />;
  }

  const scope = data?.scope || {};
  const states = Array.isArray(scope.states) ? scope.states : [];
  const perf = Array.isArray(data?.statePerformance) ? data.statePerformance : [];

  return (
    <DashboardScreen refreshing={loading} onRefresh={load} contentContainerStyle={styles.content} showSearch={false}>
      {/* Approved fintech layout: navy brand panel (real logo, Amana in
          its original burgundy AmanaScript, never yellow), scoped search
          under the panel, status card, 4 round main actions in own
          blue/green, conditional GO alert, one white service grid. */}
      <View style={styles.brandPanel}>
        <BrandLogoMark size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText numberOfLines={1} style={styles.brandLine}>
            <AppText style={styles.brandAmana}>Amana </AppText>RentalHub
          </AppText>
          <AppText style={styles.brandEyebrow}>ZONAL ADMIN</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard tourTarget="zonal_overview"
        name={String(scope.assignedZone || 'Zonal Admin').toUpperCase()}
        meta={data ? `${states.length} states` : 'Zonal Admin'}
        leftLabel="Users"
        leftValue={data?.totalUsers == null ? '-' : String(data.totalUsers)}
        rightLabel="Properties"
        rightValue={data?.totalProperties == null ? '-' : String(data.totalProperties)}
        footer={`Applications: ${data?.applications ?? '-'} · Pending verifications: ${data?.pendingVerifications ?? '-'}`}
      />
      <MainActions actions={[
        { label: 'Users', icon: 'people-outline', color: colors.blue, destination: 'ZonalList:users', tourTarget: 'zonal_workspaces', onPress: () => navigation.navigate('ZonalList', { resource: 'users' }) },
        { label: 'Properties', icon: 'home-outline', color: colors.success, destination: 'ZonalList:properties', onPress: () => navigation.navigate('ZonalList', { resource: 'properties' }) },
        { label: 'Applications', icon: 'documents-outline', color: colors.blue, destination: 'ZonalList:applications', badge: data?.applications ? String(data.applications) : undefined, onPress: () => navigation.navigate('ZonalList', { resource: 'applications' }) },
        { label: 'Verify', aliases: ['Verifications', 'Pending verifications'], icon: 'shield-checkmark-outline', color: colors.success, destination: 'ZonalList:verifications', badge: data?.pendingVerifications ? String(data.pendingVerifications) : undefined, onPress: () => navigation.navigate('ZonalList', { resource: 'verifications' }) },
      ]} />
      {Number(data?.openEscalations) > 0 ? (
        <AlertBanner
          title={`Escalations: ${data.openEscalations}`}
          destination="ZonalList:escalations"
          onPress={() => navigation.navigate('ZonalList', { resource: 'escalations' })}
        />
      ) : Number(data?.pendingVerifications) > 0 ? (
        <AlertBanner
          title={`Pending verifications: ${data.pendingVerifications}`}
          destination="ZonalList:verifications"
          onPress={() => navigation.navigate('ZonalList', { resource: 'verifications' })}
        />
      ) : null}
      <ServiceGrid services={[
        { label: 'Admins', icon: 'people-outline', destination: 'ZonalList:admins', onPress: () => navigation.navigate('ZonalList', { resource: 'admins' }) },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Escalations', icon: 'alert-circle-outline', destination: 'ZonalList:escalations', badge: data?.openEscalations ? String(data.openEscalations) : undefined, onPress: () => navigation.navigate('ZonalList', { resource: 'escalations' }) },
        { label: 'Service ops', subLabels: ['Service operations'], icon: 'construct-outline', destination: 'ZonalList:service-operations', onPress: () => navigation.navigate('ZonalList', { resource: 'service-operations' }) },
        { label: 'Register', aliases: ['Assisted registration'], icon: 'person-add-outline', destination: 'AssistedRegistration', onPress: () => navigation.navigate('AssistedRegistration') },
        { label: 'Messages', icon: 'mail-outline', destination: 'Messages', onPress: () => navigation.navigate('Messages') },
        { label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') },
        ...(protectionEntry ? [{ label: protectionEntry.title, subLabels: ['Property Protection', protectionEntry.description], icon: 'shield-checkmark-outline', destination: 'PropertyProtection', onPress: () => navigation.navigate('PropertyProtection', { view: protectionEntry.view }) }] : []),
      ]} />

      <TourTarget id="zonal_scope" label={"States in your assigned zone"}><PremiumCard>
        <AppText style={styles.sectionTitle}>{"States in zone"}</AppText>
        {perf.length === 0 ? (
          <AppText style={styles.empty}>{"No state data available."}</AppText>
        ) : (
          perf.map((row) => (
            <View key={row.state_name} style={styles.stateRow}>
              <AppText style={styles.stateName}>{row.state_name}</AppText>
              <AppText style={styles.stateMeta}>
                {row.properties}{" properties · "}{row.applications}{"applications"}</AppText>
            </View>
          ))
        )}
      </PremiumCard></TourTarget>

      <PremiumCard>
        <InfoRow
          icon="information-circle-outline"
          label={"Scope"}
          value={states.join(', ') || scope.assignedZone || '—'}
        />
      </PremiumCard>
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
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    padding: 18,
    paddingBottom: 36,
  },
  metricRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  metric: {
    flex: 1,
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  metricValue: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.lg,
    lineHeight: 28,
  },
  metricLabel: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginBottom: 8,
  },
  stateRow: {
    paddingVertical: 8,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  stateName: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  stateMeta: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 2,
  },
  empty: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  quick: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
});

export default ZonalAdminScreen;
