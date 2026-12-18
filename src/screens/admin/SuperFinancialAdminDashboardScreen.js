

import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { financialAdminService } from '../../services/financialAdminService';
import AdminAccountActions from '../../components/admin/AdminAccountActions';
import { colors } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  AlertBanner,
  DashboardScreen,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const formatCurrency = (value) => `₦${Number(value || 0).toLocaleString()}`;

const SuperFinancialAdminDashboardScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useAdminNotificationHeader(navigation);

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

  const totalRevenue = overview?.total_revenue ?? overview?.totalRevenue ?? 0;
  const pendingSettlements = overview?.pending_payments ?? overview?.pendingPayments ?? 0;
  const completedTransactions = overview?.completed_transactions ?? overview?.completedTransactions ?? 0;
  const frozenFunds = overview?.frozen_funds ?? overview?.frozenFunds ?? 0;

  const summaryCards = [
    { label: "Total Revenue", value: formatCurrency(totalRevenue), icon: 'trending-up-outline', color: colors.blue },
    { label: "Pending Settlements", value: formatCurrency(pendingSettlements), icon: 'time-outline', color: '#A66B00' },
    { label: "Completed", value: String(completedTransactions), icon: 'checkmark-circle-outline', color: colors.success },
    { label: "Frozen Funds", value: formatCurrency(frozenFunds), icon: 'snow-outline', color: colors.danger },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadOverview}>

      <StatusCard
        name={String(user?.full_name || 'National financial control').toUpperCase()}
        meta={'Super Financial'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('FinancialTransactions')}
      />
      <MainActions actions={[
        { label: 'Reports', icon: 'trending-up-outline', color: colors.blue, tourTarget: 'financial_reports', onPress: () => navigation.navigate('FinancialRevenueReport') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', color: colors.success, tourTarget: 'financial_transactions', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Withdrawals', icon: 'cash-outline', color: colors.blue, onPress: () => navigation.navigate('FinancialWithdrawals') },
        { label: 'Commissions', icon: 'people-outline', color: colors.success, onPress: () => navigation.navigate('FinancialCommissions') },
      ]} />
      <AlertBanner title={'Review pending settlements and payout requests'} icon="time-outline" onPress={() => navigation.navigate('FinancialWithdrawals')} />
      <ServiceGrid services={[
        { label: 'Controls', icon: 'shield-checkmark-outline', tourTarget: 'financial_settlements', onPress: () => navigation.navigate('FinancialControls') },
        ...(user?.is_recruitment_admin === true ? [{ label: 'Recruitment', icon: 'briefcase-outline', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadOverview },
      ]} />
      <PromoCard title={'National financial control'} subtitle={'Oversee revenue, settlements, frozen funds and commission activity nationwide.'} actionLabel={'Go'} onPress={() => navigation.navigate('FinancialRevenueReport')} />
      <AdminAccountActions navigation={navigation} />

    </DashboardScreen>
  );
};

export default SuperFinancialAdminDashboardScreen;
