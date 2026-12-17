import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';


import React, { useContext, useEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { AuthContext } from '../../context/AuthContext';
import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import { stateAdminService } from '../../services/stateAdminService';
import { colors } from '../../theme';
import { getErrorMessage, pickObject } from '../../utils/http';
import AdminAccountActions from '../../components/admin/AdminAccountActions';
import PropertyRequestWorkflowSection from '../../components/admin/PropertyRequestWorkflowSection';
import TenancyWorkflowSection from '../../components/admin/TenancyWorkflowSection';
import {
  AlertBanner,
  DashboardHero,
  DashboardNotice,
  DashboardScreen,
  DashboardSection,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import WorkspaceBoard from '../../components/dashboard/WorkspaceBoard';

const formatCurrency = (value) => `₦${Number(value || 0).toLocaleString()}`;

const StateAdminDashboardScreen = ({ navigation }) => {
  const { user } = useContext(AuthContext);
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
    <DashboardScreen refreshing={loading} onRefresh={loadDashboard}>
      <DashboardHero
        eyebrow={"STATE OPERATIONS"}
        title={`${stateName ?? "{value0}"} command centre`}
        subtitle={"Manage local users, approvals, tenancy workflows and commissions."}
        icon="map-outline"
        onRefresh={loadDashboard}
      />

      <StatusCard
        name={String(user?.full_name || stateName || 'State operations').toUpperCase()}
        meta={stateName}
        leftLabel={overviewCards[0].label}
        leftValue={overviewCards[0].value}
        rightLabel={overviewCards[1].label}
        rightValue={overviewCards[1].value}
        footer={overviewCards.slice(2).map((card) => `${card.label}: ${card.value}`).join(' · ')}
        onPress={() => navigation.navigate('AdminUsers')}
      />
      <MainActions actions={[
        { label: 'Approvals', icon: 'business-outline', color: colors.blue, onPress: () => navigation.navigate('StateAdminMigrations') },
        { label: 'Users', icon: 'people-outline', color: colors.success, badge: overviewCards[0].value !== '-' ? String(overviewCards[0].value) : undefined, onPress: () => navigation.navigate('AdminUsers') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', color: colors.blue, onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Commissions', icon: 'cash-outline', color: colors.success, onPress: () => navigation.navigate('StateAdminFinance') },
      ]} />
      <AlertBanner title={'Review state approvals, users and commissions'} icon="map-outline" onPress={() => navigation.navigate('StateAdminMigrations')} />
      <ServiceGrid services={[
        { label: 'Property Approvals', icon: 'business-outline', onPress: () => navigation.navigate('StateAdminMigrations') },
        { label: 'Users', icon: 'people-outline', onPress: () => navigation.navigate('AdminUsers') },
        { label: 'Transactions', icon: 'swap-horizontal-outline', onPress: () => navigation.navigate('FinancialTransactions') },
        { label: 'Commissions', icon: 'cash-outline', onPress: () => navigation.navigate('StateAdminFinance') },
        { label: 'Oversight', icon: 'shield-outline', onPress: () => navigation.navigate('AdminCompliance') },
        { label: 'Calculator Fees', icon: 'calculator-outline', onPress: () => navigation.navigate('RentCalculatorFeesAdmin') },
        { label: 'Appeals', icon: 'document-text-outline', onPress: () => navigation.navigate('AdminAppeals') },
        ...(hasRecruitmentAccess ? [{ label: 'Recruitment', icon: 'briefcase-outline', onPress: () => navigation.navigate('RecruitmentAdmin') }] : []),
        { label: 'Refresh', icon: 'refresh-outline', onPress: loadDashboard },
      ]} />
      <PromoCard title={'State command centre'} subtitle={'Manage local users, approvals, tenancy workflows and commissions.'} actionLabel={'Go'} onPress={() => navigation.navigate('AdminUsers')} />
<PropertyProtectionEntry />
      <AdminAccountActions navigation={navigation} />

      {!stateId ? (
        <DashboardNotice
          variant="warning"
          title={"State assignment required"}
          message={"This account must be assigned to a state before operational data can be loaded."}
        />
      ) : null}


      <DashboardSection
        title={"Management tools"}
        subtitle={"Move into a focused workflow for each administrative task."}
      >
        <WorkspaceBoard
          collapsible
          groups={[
            {
              title: "State operations",
              icon: 'map-outline',
              items: [
                {
                  label: "Property Approvals",
                  icon: 'business-outline',
                  tourTarget: 'state_management',
                  onPress: () => navigation.navigate('StateAdminMigrations'),
                },
                {
                  label: "Users",
                  icon: 'people-outline',
                  onPress: () => navigation.navigate('AdminUsers'),
                },
                {
                  label: "Transactions",
                  icon: 'swap-horizontal-outline',
                  onPress: () => navigation.navigate('FinancialTransactions'),
                },
                {
                  label: "Commissions",
                  icon: 'cash-outline',
                  onPress: () => navigation.navigate('StateAdminFinance'),
                },
                {
                  label: "Oversight",
                  icon: 'shield-outline',
                  onPress: () => navigation.navigate('AdminCompliance'),
                },
                {
                  label: "Calculator Fees",
                  icon: 'calculator-outline',
                  onPress: () => navigation.navigate('RentCalculatorFeesAdmin'),
                },
                {
                  label: "Appeals",
                  icon: 'document-text-outline',
                  onPress: () => navigation.navigate('AdminAppeals'),
                },
                ...(hasRecruitmentAccess
                  ? [
                      {
                        label: "Recruitment",
                        icon: 'people-outline',
                        onPress: () => navigation.navigate('RecruitmentAdmin'),
                      },
                    ]
                  : []),
              ],
            },
          ]}
        />
      </DashboardSection>

      <DashboardSection title={"Property request workflow"} tourTarget="state_requests">
        <PropertyRequestWorkflowSection mode="state" title={"State Tenant Property Requests"} />
      </DashboardSection>

      <DashboardSection title={"Tenancy controls"} tourTarget="state_tenancy">
        <TenancyWorkflowSection title={"State Tenancy Grace and Refund Enablement"} />
      </DashboardSection>
    </DashboardScreen>
  );
};

export default StateAdminDashboardScreen;
