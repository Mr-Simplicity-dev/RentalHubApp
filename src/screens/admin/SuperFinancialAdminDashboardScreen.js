

import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { financialAdminService } from '../../services/financialAdminService';
import { Alert, StyleSheet, View } from 'react-native';
import { colors, radius, typography } from '../../theme';
import AppText from '../../components/common/AppText';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  AlertBanner,
  DashboardScreen,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const formatCurrency = (value) => (value == null ? '—' : `₦${Number(value || 0).toLocaleString()}`);

const SuperFinancialAdminDashboardScreen = ({ navigation }) => {
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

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

  const loadOverview = async () => {
    setLoading(true);
    try {
      const response = await financialAdminService.getFinancialOverview();
      setOverview(pickObject(response, ['data', 'overview']));
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Failed",
        text2: getErrorMessage(error, 'Could not load financial overview'),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const totalRevenue = overview?.total_revenue ?? overview?.totalRevenue;
  const pendingSettlements = overview?.pending_payments ?? overview?.pendingPayments;
  const completedTransactions = overview?.completed_transactions ?? overview?.completedTransactions ;
  const frozenFunds = overview?.frozen_funds ?? overview?.frozenFunds;

  const summaryCards = [
    { label: "Total Revenue", value: formatCurrency(totalRevenue), icon: 'trending-up-outline', color: colors.blue },
    { label: "Pending Settlements", value: formatCurrency(pendingSettlements), icon: 'time-outline', color: '#A66B00' },
    { label: "Completed", value: completedTransactions == null ? '-' : String(completedTransactions), icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Frozen Funds", value: formatCurrency(frozenFunds), icon: 'snow-outline', color: colors.danger },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadOverview} showSearch={false}>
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
          <AppText style={styles.brandEyebrow}>SUPER FINANCIAL</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard
        name={String(user?.full_name || 'National financial control').toUpperCase()}
        meta={'Super Financial'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        searchOnPress={() => navigation.navigate('FinancialTransactions')}
        onRightSearchPress={() => navigation.navigate('FinancialWithdrawals')}
      />
      <MainActions actions={[
        { label: 'Reports', icon: 'trending-up-outline', color: colors.blue, destination: 'FinancialRevenueReport', tourTarget: 'financial_reports', onPress: () => navigation.navigate('FinancialRevenueReport') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', color: colors.success, destination: 'FinancialTransactions', tourTarget: 'financial_transactions', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Withdrawals', icon: 'cash-outline', color: colors.blue, destination: 'FinancialWithdrawals', onPress: () => navigation.navigate('FinancialWithdrawals') },
        { label: 'Commissions', icon: 'people-outline', color: colors.success, destination: 'FinancialCommissions', onPress: () => navigation.navigate('FinancialCommissions') },
      ]} />
      {Number(pendingSettlements) > 0 ? (
        <AlertBanner
          title={`Pending Settlements: ${summaryCards[1].value}`}
          destination="FinancialWithdrawals"
          onPress={() => navigation.navigate('FinancialWithdrawals')}
        />
      ) : null}
      <ServiceGrid services={[
        { label: 'Controls', icon: 'shield-checkmark-outline', destination: 'FinancialControls', tourTarget: 'financial_settlements', onPress: () => navigation.navigate('FinancialControls') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Payment History', icon: 'receipt-outline', destination: 'PaymentHistory', onPress: () => navigation.navigate('PaymentHistory') },
        ...(user?.is_recruitment_admin === true ? [{ label: 'Recruitment', icon: 'briefcase-outline', destination: 'RecruitmentAdmin', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', destination: 'action:refresh', onPress: loadOverview },
        ...(user?.user_type !== 'super_admin' ? [{ label: 'Staff ID', icon: 'id-card-outline', destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') }] : []),
        { label: 'Settings', icon: 'settings-outline', destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        { label: isImpersonating ? 'Exit admin' : 'Logout', icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline', destination: isImpersonating ? 'session:exit-admin' : 'session:logout', onPress: confirmSessionAction },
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

export default SuperFinancialAdminDashboardScreen;
