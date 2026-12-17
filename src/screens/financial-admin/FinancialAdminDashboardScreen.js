

import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { financialAdminService } from '../../services/financialAdminService';
import AdminAccountActions from '../../components/admin/AdminAccountActions';
import { colors } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  ActionRow,
  AlertBanner,
  DashboardHero,
  DashboardScreen,
  DashboardSection,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import WorkspaceBoard from '../../components/dashboard/WorkspaceBoard';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';

const formatCurrency = (value) => `₦${Number(value || 0).toLocaleString()}`;

const FinancialAdminDashboardScreen = ({ navigation }) => {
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
  const pendingPayments = overview?.pending_payments ?? overview?.pendingPayments ?? 0;
  const completedTransactions = overview?.completed_transactions ?? overview?.completedTransactions ?? 0;

  const summaryCards = [
    { label: "Revenue", value: formatCurrency(totalRevenue), icon: 'trending-up-outline', color: colors.blue },
    { label: "Pending", value: formatCurrency(pendingPayments), icon: 'time-outline', color: '#A66B00' },
    { label: "Completed", value: String(completedTransactions), icon: 'checkmark-circle-outline', color: colors.success },
  ];

  const actionCards = [
    { label: "Revenue Reports", subtitle: "Track income and settlement trends", icon: 'trending-up-outline', route: 'FinancialRevenueReport' },
    { label: "Transactions", subtitle: "Review individual payment activity", icon: 'swap-horizontal-outline', route: 'FinancialTransactions' },
    { label: "Withdrawals", subtitle: "Approve and monitor payout requests", icon: 'cash-outline', route: 'FinancialWithdrawals' },
    { label: "Commissions", subtitle: "Manage agent and platform commissions", icon: 'people-outline', route: 'FinancialCommissions' },
    { label: "Controls & Reconciliation", subtitle: "Audit trails, frozen funds, settlement health and exports", icon: 'shield-checkmark-outline', route: 'FinancialControls' },
  ];

  return (
    <DashboardScreen refreshing={loading} onRefresh={loadOverview}>
      <DashboardHero
        eyebrow={"FINANCIAL CONTROL"}
        title={"Money at a glance"}
        subtitle={"Review revenue, settlements, commissions and payout activity."}
        icon="analytics-outline"
        onRefresh={loadOverview}
      />

      <StatusCard
        name={String(user?.full_name || 'Money at a glance').toUpperCase()}
        meta={'Financial Control'}
        leftLabel={summaryCards[0].label}
        leftValue={summaryCards[0].value}
        rightLabel={summaryCards[1].label}
        rightValue={summaryCards[1].value}
        footer={summaryCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('FinancialTransactions')}
      />
      <MainActions actions={[
        { label: 'Reports', icon: 'trending-up-outline', color: colors.blue, onPress: () => navigation.navigate('FinancialRevenueReport') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', color: colors.success, onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Withdrawals', icon: 'cash-outline', color: colors.blue, onPress: () => navigation.navigate('FinancialWithdrawals') },
        { label: 'Commissions', icon: 'people-outline', color: colors.success, onPress: () => navigation.navigate('FinancialCommissions') },
      ]} />
      <AlertBanner title={'Review pending settlements and payout requests'} icon="time-outline" onPress={() => navigation.navigate('FinancialWithdrawals')} />
      <ServiceGrid services={[
        { label: 'Revenue Reports', icon: 'trending-up-outline', onPress: () => navigation.navigate('FinancialRevenueReport') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Withdrawals', icon: 'cash-outline', onPress: () => navigation.navigate('FinancialWithdrawals') },
        { label: 'Commissions', icon: 'people-outline', onPress: () => navigation.navigate('FinancialCommissions') },
        { label: 'Controls', icon: 'shield-checkmark-outline', onPress: () => navigation.navigate('FinancialControls') },
        ...(user?.is_recruitment_admin === true ? [{ label: 'Recruitment', icon: 'briefcase-outline', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadOverview },
      ]} />
      <PromoCard title={'Money at a glance'} subtitle={'Review revenue, settlements, commissions and payout activity.'} actionLabel={'Go'} onPress={() => navigation.navigate('FinancialRevenueReport')} />
      <AdminAccountActions navigation={navigation} />


      <DashboardSection
        title={"Financial operations"}
        subtitle={"Open a focused workspace instead of managing everything on one page."}
      >
        <WorkspaceBoard
          collapsible
          groups={[
            {
              title: "Financial operations",
              icon: 'cash-outline',
              items: [
                {
                  label: "Revenue Reports",
                  icon: 'trending-up-outline',
                  tourTarget: 'financial_reports',
                  onPress: () => navigation.navigate('FinancialRevenueReport'),
                },
                {
                  label: "Transactions",
                  icon: 'swap-horizontal-outline',
                  tourTarget: 'financial_transactions',
                  onPress: () => navigation.navigate('FinancialTransactions'),
                },
                {
                  label: "Withdrawals",
                  icon: 'cash-outline',
                  onPress: () => navigation.navigate('FinancialWithdrawals'),
                },
                {
                  label: "Commissions",
                  icon: 'people-outline',
                  onPress: () => navigation.navigate('FinancialCommissions'),
                },
                {
                  label: "Controls & Reconciliation",
                  icon: 'shield-checkmark-outline',
                  tourTarget: 'financial_settlements',
                  onPress: () => navigation.navigate('FinancialControls'),
                },
              ],
            },
          ]}
        />
      </DashboardSection>

      {user?.is_recruitment_admin === true ? (
        <DashboardSection title={"People operations"}>
          <ActionRow
            title={"Recruitment"}
            subtitle={"Review roles, candidates and hiring activity."}
            icon="people-outline"
            onPress={() => navigation.navigate('RecruitmentAdmin')}
          />
        </DashboardSection>
      ) : null}
    </DashboardScreen>
  );
};

export default FinancialAdminDashboardScreen;
