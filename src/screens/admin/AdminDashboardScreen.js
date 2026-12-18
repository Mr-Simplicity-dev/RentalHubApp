import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import { adminService } from '../../services/adminService';
import { getErrorMessage, pickObject } from '../../utils/http';
import TenancyWorkflowSection from '../../components/admin/TenancyWorkflowSection';
import PropertyRequestWorkflowSection from '../../components/admin/PropertyRequestWorkflowSection';
import { Alert, StyleSheet, View } from 'react-native';
import { colors, radius, typography } from '../../theme';
import AppText from '../../components/common/AppText';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { entryFor } from '../../propertyProtection/workflow.cjs';
import {
  AlertBanner,
  DashboardScreen,
  DashboardSection,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const AdminDashboardScreen = ({ navigation }) => {
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const role = String(user?.user_type || '').trim().toLowerCase();
  const isCoreAdmin = role === 'admin' || role === 'super_admin';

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

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await adminService.getStats();
      setStats(pickObject(response, ['data']) || {});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load admin dashboard'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    { label: "Users", value: stats.totalUsers ?? stats.total_tenants ?? '-', route: 'AdminUsers', icon: 'people-outline', color: colors.blue },
    { label: "Properties", value: stats.totalProperties ?? stats.total_properties ?? '-', route: 'AdminProperties', params: { pending: false }, icon: 'business-outline', color: colors.navy },
    { label: 'Property Approvals', value: 'Review', route: 'AdminProperties', params: { pending: true }, icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Applications", value: stats.applications ?? stats.total_applications ?? '-', route: 'AdminApplications', icon: 'documents-outline', color: '#A66B00' },
    { label: "Verifications", value: stats.pendingVerifications ?? stats.pending_verification ?? '-', route: 'AdminVerifications', icon: 'shield-checkmark-outline', color: colors.success },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadStats} showSearch={false}>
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
          <AppText style={styles.brandEyebrow}>{role === 'lga_admin' ? 'LGA ADMIN' : 'ADMIN'}</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(user?.full_name || 'Administration hub').toUpperCase()}
        meta={role === 'lga_admin' ? 'LGA Admin' : 'Admin'}
        leftLabel={cards[0].label}
        leftValue={cards[0].value}
        rightLabel={cards[1].label}
        rightValue={cards[1].value}
        footer={cards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
      />
      <MainActions actions={[
        { label: 'Users', icon: 'people-outline', color: colors.blue, destination: 'AdminUsers', tourTarget: role === 'lga_admin' ? 'lga_admin_services' : 'admin_workspaces', badge: cards[0].value !== '-' ? String(cards[0].value) : undefined, onPress: () => navigation.navigate('AdminUsers') },
        { label: 'Properties', icon: 'business-outline', color: colors.success, destination: 'AdminProperties:pending=false', badge: cards[1].value !== '-' ? String(cards[1].value) : undefined, onPress: () => navigation.navigate('AdminProperties', { pending: false }) },
        { label: 'Approvals', aliases: ['Property Approvals'], icon: 'checkmark-circle-outline', color: colors.blue, destination: 'AdminProperties:pending=true', onPress: () => navigation.navigate('AdminProperties', { pending: true }) },
        { label: 'Verifications', icon: 'shield-checkmark-outline', color: colors.success, destination: 'AdminVerifications', badge: cards[4].value !== '-' ? String(cards[4].value) : undefined, onPress: () => navigation.navigate('AdminVerifications') },
      ]} />
      {Number(cards[4].value) > 0 ? (
        <AlertBanner
          title={`Verifications: ${cards[4].value}`}
          destination="AdminVerifications"
          onPress={() => navigation.navigate('AdminVerifications')}
        />
      ) : null}
      <ServiceGrid services={[
        { label: 'Property Requests', icon: 'document-text-outline', destination: 'AdminPropertyRequests', onPress: () => navigation.navigate('AdminPropertyRequests') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Applications', icon: 'documents-outline', destination: 'AdminApplications', badge: cards[3].value !== '-' ? String(cards[3].value) : undefined, onPress: () => navigation.navigate('AdminApplications') },
        { label: 'Inspections', icon: 'search-outline', destination: 'AdminInspections', onPress: () => navigation.navigate('AdminInspections') },
        { label: 'Evidence Verifications', icon: 'shield-checkmark-outline', destination: 'AdminEvidenceVerifications', onPress: () => navigation.navigate('AdminEvidenceVerifications') },
        { label: 'Agent Commissions', icon: 'trending-up-outline', destination: 'AgentCommissionAdmin', onPress: () => navigation.navigate('AgentCommissionAdmin') },
        { label: 'Lawyer Invites', icon: 'mail-outline', destination: 'AdminLawyerInvites', onPress: () => navigation.navigate('AdminLawyerInvites') },
        { label: 'Ledger', icon: 'receipt-outline', destination: 'AdminLedger', onPress: () => navigation.navigate('AdminLedger') },
        { label: 'Service Bookings', icon: 'calendar-outline', destination: 'ServiceBookings', onPress: () => navigation.navigate('ServiceBookings') },
        { label: 'Safety Compliance', icon: 'shield-outline', destination: 'FumigationCompliance', onPress: () => navigation.navigate('FumigationCompliance') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        ...(isCoreAdmin ? [{ label: 'Compliance & Risk', icon: 'shield-outline', destination: 'AdminCompliance', tourTarget: 'admin_compliance', onPress: () => navigation.navigate('AdminCompliance') },{ label: 'Agent Assignments', icon: 'people-circle-outline', destination: 'AdminAgentAssignments', onPress: () => navigation.navigate('AdminAgentAssignments') }] : [{ label: 'Transportation', icon: 'car-outline', destination: 'AdminTransportationDashboard', onPress: () => navigation.navigate('AdminTransportationDashboard') },{ label: 'Fumigation & Cleaning', icon: 'sparkles-outline', destination: 'AdminFumigationDashboard', onPress: () => navigation.navigate('AdminFumigationDashboard') }]),
        ...(user?.is_recruitment_admin === true ? [{ label: 'Recruitment', icon: 'briefcase-outline', destination: 'RecruitmentAdmin', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', destination: 'action:refresh', onPress: loadStats },
        ...(protectionEntry ? [{ label: protectionEntry.title, subLabels: ['Property Protection', protectionEntry.description], icon: 'shield-checkmark-outline', destination: 'PropertyProtection', onPress: () => navigation.navigate('PropertyProtection', { view: protectionEntry.view }) }] : []),
        ...(user?.user_type !== 'super_admin' ? [{ label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') }] : []),
        { label: 'Settings', icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        { label: isImpersonating ? 'Exit admin' : 'Logout', icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline', destination: isImpersonating ? 'session:exit-admin' : 'session:logout', onPress: confirmSessionAction },
      ]} />

      <DashboardSection
        title={"Property request workflow"}
        tourTarget={role === 'lga_admin' ? 'lga_admin_requests' : 'admin_workflows'}
      >
        <PropertyRequestWorkflowSection mode="state" title={"Tenant Property Requests"} />
      </DashboardSection>

      <DashboardSection
        title={"Tenancy controls"}
        tourTarget={role === 'lga_admin' ? 'lga_admin_tenancy' : undefined}
      >
        <TenancyWorkflowSection title={"LGA Tenancy Grace and Refund Enablement"} />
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

export default AdminDashboardScreen;
