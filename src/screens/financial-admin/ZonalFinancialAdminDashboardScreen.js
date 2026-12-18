

import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {Alert,
  ScrollView,
  StyleSheet,
  View,} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import {
  InfoRow,
  PremiumCard,
  StatusPill,
} from '../../components/common/PremiumLayout';
import {
  DashboardNotice,
  DashboardScreen,
  DashboardSection,
  AlertBanner,
  MainActions,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { financialAdminService } from '../../services/financialAdminService';
import { colors, radius, typography, typeScale } from '../../theme';
import { getErrorMessage, pickList, pickObject } from '../../utils/http';

import AppText from '../../components/common/AppText';
import BrandLogoMark from '../../components/brand/BrandLogoMark';
import { DashboardSearchBar } from '../../components/dashboard/DashboardSearch';
import { WithdrawalRequestModal } from './LgaFinancialAdminDashboardScreen';

const formatCurrency = (value, fallback = '₦0') => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return `₦${numeric.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
};

const formatDate = (value) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getStatusColor = (status) => {
  const normalized = String(status || '').toLowerCase();
  if (['approved', 'paid', 'completed'].includes(normalized)) return colors.success;
  if (['rejected', 'failed', 'cancelled'].includes(normalized)) return colors.danger;
  return colors.warning;
};

const maskAccountNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return 'Not provided';
  return `••••••${digits.slice(-4)}`;
};

const ZonalFinancialAdminDashboardScreen = ({ navigation }) => {
  const interfaceLanguage = 'en';
  const { user, exitImpersonation, isImpersonating, logout } = useContext(AuthContext);
  const [snapshot, setSnapshot] = useState({});
  const [withdrawals, setWithdrawals] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [withdrawalModalVisible, setWithdrawalModalVisible] = useState(false);
  const [snapshotLoaded, setSnapshotLoaded] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);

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

  const loadFinanceData = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    const [snapshotResult, historyResult, overviewResult] = await Promise.allSettled([
      financialAdminService.getPersonalWithdrawable(),
      financialAdminService.getPersonalWithdrawalHistory(),
      financialAdminService.getZonalOverview(),
    ]);

    const failures = [];
    if (snapshotResult.status === 'fulfilled') {
      setSnapshot(pickObject(snapshotResult.value, ['data', 'snapshot']) || {});
      setSnapshotLoaded(true);
    } else {
      failures.push(getErrorMessage(snapshotResult.reason, 'Could not load your commission balance.'));
    }
    if (historyResult.status === 'fulfilled') {
      setWithdrawals(pickList(historyResult.value, ['data', 'withdrawals', 'history']));
      setHistoryLoaded(true);
    } else {
      failures.push(getErrorMessage(historyResult.reason, 'Could not load your withdrawal history.'));
    }
    if (overviewResult.status === 'fulfilled') {
      setOverview(pickObject(overviewResult.value, ['data']) || null);
    } else {
      failures.push(getErrorMessage(overviewResult.reason, 'Could not load zone finance overview.'));
    }

    if (failures.length) {
      const message = failures.join(' ');
      setLoadError(message);
      Toast.show({ type: 'error', text1: "Some finance data did not load", text2: message });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  const zone = user?.assigned_zone || user?.zone || '';
  const jurisdiction = zone ? `${zone} Zone` : 'No assigned zone is configured for this account.';

  const withdrawable = Number(snapshot?.withdrawable_amount || 0);
  const totalEarned = Number(snapshot?.total_earned || 0);
  const pendingCount = withdrawals.filter(
    (item) => String(item?.status || 'pending').toLowerCase() === 'pending'
  ).length;
  const totalRequested = withdrawals.reduce(
    (sum, item) => sum + Number(item?.amount || 0),
    0
  );

  const zoneMetrics = useMemo(() => {
    if (!overview) return [];
    return [
      { label: "Zone revenue", value: overview?.totalRevenue == null ? '—' : formatCurrency(overview.totalRevenue) },
      { label: "Completed", value: overview?.completedPayments == null ? '-' : String(overview.completedPayments) },
      { label: "Pending payouts", value: overview?.withdrawals?.pending == null ? '-' : String(overview.withdrawals.pending) },
      { label: "Paid out", value: overview?.withdrawals?.paidOut == null ? '—' : formatCurrency(overview.withdrawals.paidOut) },
    ];
  }, [overview, interfaceLanguage]);

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadFinanceData} showSearch={false}>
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
          <AppText style={styles.brandEyebrow}>ZONAL FINANCE</AppText>
          <AppText accessibilityRole="header" style={styles.brandTitle}>
            Hello, {String(user?.full_name || 'there').split(' ')[0]}
          </AppText>
        </View>
      </View>
      <DashboardSearchBar />

      <StatusCard tourTarget="lga_financial_overview"
        name={String(user?.full_name || 'Zonal Finance').toUpperCase()}
        meta={jurisdiction}
        leftLabel="Withdrawable"
        leftValue={snapshotLoaded ? formatCurrency(withdrawable) : '—'}
        rightLabel="Total earned"
        rightValue={snapshotLoaded ? formatCurrency(totalEarned) : '—'}
        footer={`Zone revenue: ${overview?.totalRevenue == null ? '—' : formatCurrency(overview.totalRevenue)} · Pending: ${historyLoaded ? pendingCount : '—'}`}
        searchOnPress={() => setWithdrawalModalVisible(true)}
      />
      <MainActions actions={[
        { label: 'Withdraw', icon: 'cash-outline', color: colors.blue, destination: 'action:withdraw', tourTarget: 'lga_financial_withdrawal', badge: withdrawable >= 1000 ? 'Available' : undefined, onPress: () => setWithdrawalModalVisible(true) },
        { label: 'Refresh', icon: 'refresh-outline', color: colors.success, destination: 'action:refresh', onPress: loadFinanceData },
        { label: 'Settings', icon: 'settings-outline', color: colors.blue, destination: 'Settings', onPress: () => navigation.navigate('Settings') },
        { label: 'Staff ID', icon: 'id-card-outline', color: colors.success, destination: 'MyStaffIdentity', onPress: () => navigation.navigate('MyStaffIdentity') },
      ]} />
      {loadError || pendingCount > 0 ? (
        <AlertBanner
          title={loadError ? 'Some finance data did not load' : `${pendingCount} withdrawal request(s) pending`}
          icon="wallet-outline"
          destination="action:refresh"
          onPress={loadFinanceData}
        />
      ) : null}
      <ServiceGrid services={[
        { label: 'Revenue Reports', icon: 'trending-up-outline', destination: 'FinancialRevenueReport', onPress: () => navigation.navigate('FinancialRevenueReport') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', destination: 'FinancialTransactions', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Withdrawals', icon: 'cash-outline', destination: 'FinancialWithdrawals', onPress: () => navigation.navigate('FinancialWithdrawals') },
        { label: 'Commissions', icon: 'people-outline', destination: 'FinancialCommissions', onPress: () => navigation.navigate('FinancialCommissions') },
        { label: 'Financial Controls', icon: 'shield-checkmark-outline', destination: 'FinancialControls', onPress: () => navigation.navigate('FinancialControls') },
        { label: 'Property Market', icon: 'compass-outline', destination: 'PropertyList', onPress: () => navigation.navigate('PropertyList') },
        { label: 'Location', icon: 'location-outline', destination: 'LocationInfo', onPress: () => navigation.navigate('LocationInfo') },
        { label: 'Payment History', icon: 'receipt-outline', destination: 'PaymentHistory', onPress: () => navigation.navigate('PaymentHistory') },
        { label: isImpersonating ? 'Exit admin' : 'Logout', icon: isImpersonating ? 'return-up-back-outline' : 'log-out-outline', destination: isImpersonating ? 'session:exit-admin' : 'session:logout', onPress: confirmSessionAction },
      ]} />

      <DashboardNotice
        title={"Assigned jurisdiction"}
        message={jurisdiction}
        variant={zone ? 'info' : 'warning'}
      />

      {loadError ? (
        <View style={styles.noticeSpacing}>
          <DashboardNotice
            message={`${loadError ?? "{value0}"} Pull down or use the refresh icon to try again.`}
            title={"Partial data shown"}
            variant="warning"
          />
        </View>
      ) : null}

      {overview ? (
        <DashboardSection subtitle={"Aggregated payments and payouts for your zone."} title={"Zone overview"}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.zoneMetricRow}>
              {zoneMetrics.map((metric) => (
                <View key={metric.label} style={styles.zoneMetricCard}>
                  <AppText minFontSize={12} style={styles.zoneMetricLabel}>{metric.label}</AppText>
                  <AppText minFontSize={16} numberOfLines={1} adjustsFontSizeToFit style={styles.zoneMetricValue}>{metric.value}</AppText>
                </View>
              ))}
            </View>
          </ScrollView>
        </DashboardSection>
      ) : null}

      <DashboardSection subtitle={`Total requested: ${formatCurrency(totalRequested) ?? "{value0}"}`} title={"Withdrawal history"} tourTarget="lga_financial_history">
        {withdrawals.length === 0 ? (
          <PremiumCard style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Icon name="receipt-outline" size={23} color={colors.blue} />
            </View>
            <AppText style={styles.emptyTitle}>{"No withdrawal requests yet"}</AppText>
            <AppText style={styles.emptyMessage}>{"Your personal commission payout requests will appear here."}</AppText>
          </PremiumCard>
        ) : (
          withdrawals.map((withdrawal, index) => {
            const status = String(withdrawal?.status || 'pending').toLowerCase();
            return (
              <PremiumCard key={String(withdrawal?.id || `${withdrawal?.requested_at || 'request'}-${index}`)}>
                <View style={styles.historyHeader}>
                  <View style={styles.historyAmountWrap}>
                    <AppText style={styles.historyLabel}>{"Requested amount"}</AppText>
                    <AppText style={styles.historyAmount}>{formatCurrency(withdrawal?.amount)}</AppText>
                  </View>
                  <StatusPill label={status} color={getStatusColor(status)} />
                </View>
                <InfoRow
                  icon="business-outline"
                  label={"Bank account"}
                  value={`${withdrawal?.bank_name || 'Bank not available'} · ${maskAccountNumber(withdrawal?.account_number)}`}
                />
                <InfoRow icon="person-outline" label={"Account name"} value={withdrawal?.account_name || 'Not available'} />
                <InfoRow icon="calendar-outline" label={"Requested"} value={formatDate(withdrawal?.requested_at || withdrawal?.created_at)} />
              </PremiumCard>
            );
          })
        )}
      </DashboardSection>

      <WithdrawalRequestModal
        onClose={() => setWithdrawalModalVisible(false)}
        onSubmitted={loadFinanceData}
        visible={withdrawalModalVisible}
        withdrawable={withdrawable}
      />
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
  noticeSpacing: {
    marginTop: 10,
  },
  metricsSpacing: {
    marginTop: 16,
  },
  emptyCard: {
    alignItems: 'center',
    marginBottom: 0,
    paddingVertical: 28,
  },
  emptyIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBlue,
    borderRadius: 14,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: typography.bold,
    fontSize: typeScale.base,
    lineHeight: 24,
    marginTop: 12,
  },
  emptyMessage: {
    color: colors.muted,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 5,
    paddingHorizontal: 10,
    textAlign: 'center',
  },
  historyHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  historyAmountWrap: {
    flex: 1,
  },
  historyLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'uppercase',
  },
  historyAmount: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: typeScale.xl,
    lineHeight: 32,
    marginTop: 3,
  },
  zoneMetricRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 6,
  },
  zoneMetricCard: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 132,
    padding: 12,
  },
  zoneMetricLabel: {
    color: colors.muted,
    fontFamily: typography.medium,
    fontSize: 12,
    lineHeight: 17,
    textTransform: 'uppercase',
  },
  zoneMetricValue: {
    color: colors.navy,
    fontFamily: typography.bold,
    fontSize: 18,
    lineHeight: 26,
    marginTop: 4,
  },
});

export default ZonalFinancialAdminDashboardScreen;
