import useAdminNotificationHeader from '../../hooks/useAdminNotificationHeader';
import useUnreadActivity from '../../hooks/useUnreadActivity';
import PropertyProtectionEntry from '../../components/dashboard/PropertyProtectionEntry';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import Toast from 'react-native-toast-message';
import { agentService } from '../../services/agentService';
import { getErrorMessage, pickObject } from '../../utils/http';
import {
  AlertBanner,
  DashboardNotice,
  DashboardScreen,
  MainActions,
  PromoCard,
  ServiceGrid,
  StatusCard,
} from '../../components/dashboard/DashboardKit';
import { colors } from '../../theme';

const AgentDashboardScreen = ({ navigation }) => {
  const { unreadMessages } = useUnreadActivity();
  const interfaceLanguage = useInterfaceLanguage();
  const [profile, setProfile] = useState(null);

  useAdminNotificationHeader(navigation);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await agentService.getProfile();
        setProfile(pickObject(response, ['data']) || null);
      } catch (error) {
        Toast.show({
          type: 'error',
          text1: ui("Failed"),
          text2: getErrorMessage(error, 'Could not load agent profile'),
        });
      }
    };

    loadProfile();
  }, []);

  const assignment = profile?.agent_assignment;

  return (
    <DashboardScreen>
<PropertyProtectionEntry />

      <StatusCard
        name={String(profile?.full_name || assignment?.landlord_name || 'RentalHub Agent').toUpperCase()}
        meta={ui('Agent')}
        leftLabel={ui('Assignment')}
        leftValue={assignment ? ui('Active') : ui('Pending')}
        rightLabel={ui('Unread messages')}
        rightValue={String(unreadMessages || 0)}
        footer={assignment ? `${ui('Assigned to')} ${assignment.landlord_name || ui('your landlord')}` : ui('No active assignment yet')}
        onPress={() => navigation.navigate('Messages')}
      />
      <MainActions actions={[
        { label: ui('Properties'), icon: 'business-outline', color: colors.blue, tourTarget: 'agent_properties', onPress: () => navigation.navigate('MyProperties') },
        { label: ui('Add Property'), icon: 'add-circle-outline', color: colors.success, onPress: () => navigation.navigate('AddProperty') },
        { label: ui('Messages'), icon: 'chatbubbles-outline', color: colors.blue, badge: unreadMessages > 0 ? String(unreadMessages) : undefined, onPress: () => navigation.navigate('Messages') },
        { label: ui('Earnings'), icon: 'trending-up-outline', color: colors.success, tourTarget: 'agent_commissions', onPress: () => navigation.navigate('AgentEarnings') },
      ]} />
      <AlertBanner
        title={assignment ? ui('Manage your delegated properties') : ui('No active assignment yet')}
        icon={assignment ? 'business-outline' : 'alert-circle-outline'}
        onPress={() => navigation.navigate(assignment ? 'MyProperties' : 'MyStaffIdentity')}
      />
      <ServiceGrid services={[
        { label: ui('Withdrawals'), icon: 'wallet-outline', tourTarget: 'agent_withdrawals', onPress: () => navigation.navigate('AgentWithdrawals') },
        { label: 'Staff ID', icon: 'id-card-outline', onPress: () => navigation.navigate('MyStaffIdentity') },
        { label: ui('Migration'), icon: 'swap-horizontal-outline', onPress: () => navigation.navigate('StateMigration') },
      ]} />
      <PromoCard title={ui('Grow your listings')} subtitle={ui('Publish a new listing for your landlord.')} actionLabel={ui('Add')} onPress={() => navigation.navigate('AddProperty')} />

      {!assignment ? (
        <DashboardNotice
          variant="warning"
          title={ui("No active assignment yet")}
          message={ui("Your account is active but not yet linked to a landlord profile.")}
          tourTarget="agent_assignment"
        />
      ) : (
        <DashboardNotice
          title={ui("Assigned to {value0}", {value0: (assignment.landlord_name || ui("your landlord"))})}
          tourTarget="agent_assignment"
          message={ui("Property enquiries")}
        />
      )}

    </DashboardScreen>
  );
};

export default AgentDashboardScreen;
