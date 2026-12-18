import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import { stateAdminService } from '../../services/stateAdminService';
import { Alert, StyleSheet, View } from 'react-native';
import { colors, radius, typography } from '../../theme';
import AppText from '../../components/common/AppText';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { entryFor } from '../../propertyProtection/workflow.cjs';
import { getErrorMessage, pickObject } from '../../utils/http';
import PropertyRequestWorkflowSection from '../../components/admin/PropertyRequestWorkflowSection';
import TenancyWorkflowSection from '../../components/admin/TenancyWorkflowSection';
import {
  DashboardNotice,
  DashboardScreen,
  DashboardSection,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';

const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const StateAdminDashboardScreen = ({ navigation }) => {
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  const stateId = user?.assigned_state || user?.state_id || user?.stateId;
  const stateName =
    user?.assigned_state_name ||
    user?.assigned_state ||
    user?.state_name ||
    'Your state';
  const hasRecruitmentAccess =
    user?.user_type === 'recruitment_admin' || user?.is_recruitment_admin === true;

  useAdminNotificationHeader(navigation);

  // Logout / exit-impersonation, regrouped from the old AdminAccountActions
  // pill row into the service grid (Profile stays the header avatar only).
  const confirmSessionAction = () => {
    if (isImpersonating) {
      Alert.alert(
        "Exit impersonation",
        "Return to your original super-admin dashboard?",
        [
          { text: "Cancel", style: 'cancel' },
          {
            text: "Exit admin",
            onPress: () => {
              exitImpersonation().catch((error) => {
                Alert.alert(
                  "Could not exit impersonation",
                  error?.message || "Please sign out and sign in again."
                );
              });
            },
          },
        ]
      );
      return;
    }
    Alert.alert("Logout", "Do you want to sign out of this admin session?", [
      { text: "Cancel", style: 'cancel' },
      { text: "Logout", style: 'destructive', onPress: logout },
    ]);
  };

  // Property Protection entrance regrouped from its old stacked section
  // into the service grid; same entry, route guard and destination.
  const protectionEntry = (() => {
    const entry = entryFor(user);
    const routeNames = navigation.getState?.()?.routeNames || [];
    return entry && (!routeNames.length || routeNames.includes('PropertyProtection')) ? entry : null;
  })();

  const loadDashboard = async () => {
    if (!stateId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await stateAdminService.getStateDashboardData();
      setDashboard(pickObject(response, ['data', 'dashboard']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load state dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [stateId]);

  const overview = dashboard?.summary || dashboard || {};
  const overviewCards = [
    { label: "Managed users", value: overview.total_managed_users ?? '-', icon: 'people-outline', color: colors.blue },
    { label: "Pending commission", value: formatCurrency(overview.total_pending_commission), icon: 'hourglass-outline', color: '#A66B00' },
    { label: "Weekly available", value: formatCurrency(overview.weekly_withdrawable), icon: 'wallet-outline', color: colors.success },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard} showSearch={false}>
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
          <AppText style={styles.brandEyebrow}>STATE ADMIN</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(user?.full_name || stateName || 'State operations').toUpperCase()}
        meta={stateName}
        leftLabel={overviewCards[0].label}
        leftValue={overviewCards[0].value}
        rightLabel={overviewCards[1].label}
        rightValue={overviewCards[1].value}
        footer={overviewCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('AdminUsers')}
        onRightSearchPress={() => navigation.navigate('StateAdminFinance')}
      />
      <MainActions actions={[
        { label: 'Approvals', icon: 'business-outline', color: colors.blue, destination: 'StateAdminMigrations', tourTarget: 'state_management', onPress: () => navigation.navigate('StateAdminMigrations') },
        { label: 'Users', icon: 'people-outline', color: colors.success, destination: 'AdminUsers', badge: overviewCards[0].value !== '-' ? String(overviewCards[0].value) : undefined, onPress: () => navigation.navigate('AdminUsers') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', color: colors.blue, destination: 'FinancialTransactions', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Commissions', icon: 'cash-outline', color: colors.success, destination: 'StateAdminFinance', onPress: () => navigation.navigate('StateAdminFinance') },
      ]} />
      <ServiceGrid services={[
        { label: 'Property Requests', icon: 'document-text-outline', destination: 'AdminPropertyRequests', onPress: () => navigation.navigate('AdminPropertyRequests') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'State Transport', icon: 'car-outline', destination: 'AdminTransportationStateDashboard', onPress: () => navigation.navigate('AdminTransportationStateDashboard') },
        { label: 'State Fumigation', icon: 'sparkles-outline', destination: 'AdminFumigationStateDashboard', onPress: () => navigation.navigate('AdminFumigationStateDashboard') },
        { label: 'Service Bookings', icon: 'calendar-outline', destination: 'ServiceBookings', onPress: () => navigation.navigate('ServiceBookings') },
        { label: 'Safety Compliance', icon: 'shield-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Verify Case', icon: 'shield-checkmark-outline', destination: 'VerifyCase', onPress: () => navigation.navigate('VerifyCase') },
        { label: 'Oversight', icon: 'shield-outline', destination: 'AdminCompliance', onPress: () => navigation.navigate('AdminCompliance') },
        { label: 'Calculator Fees', icon: 'calculator-outline', destination: 'RentCalculatorFeesAdmin', onPress: () => navigation.navigate('RentCalculatorFeesAdmin') },
        { label: 'Appeals', icon: 'document-text-outline', destination: 'AdminAppeals', onPress: () => navigation.navigate('AdminAppeals') },
        ...(hasRecruitmentAccess ? [{ label: 'Recruitment', icon: 'briefcase-outline', destination: 'RecruitmentAdmin', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', destination: 'action:refresh', onPress: loadDashboard },
        ...(protectionEntry ? [{ label: protectionEntry.title, subLabels: ['Property Protection', protectionEntry.description], icon: 'shield-checkmark-outline', destination: 'PropertyProtection', onPress: () => navigation.navigate('PropertyProtection', { view: protectionEntry.view }) }] : []),
        ...(user?.user_type !== 'super_admin' ? [{ label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') }] : []),
        { label: 'Settings', icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        { label: isImpersonating ? 'Exit admin' : 'Logout', icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline', destination: isImpersonating ? 'session:exit-admin' : 'session:logout', onPress: confirmSessionAction },
      ]} />

      {!stateId ? (
        <DashboardNotice
          variant="warning"
          title={"State assignment required"}
          message={"This account must be assigned to a state before operational data can be loaded."}
        />
      ) : null}

      <DashboardSection title={"Property request workflow"} tourTarget="state_requests">
        <PropertyRequestWorkflowSection mode="state" title={"State Tenant Property Requests"} />
      </DashboardSection>

      <DashboardSection title={"Tenancy controls"} tourTarget="state_tenancy">
        <TenancyWorkflowSection title={"State Tenancy Grace and Refund Enablement"} />
      </DashboardSection>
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

export default StateAdminDashboardScreen;
